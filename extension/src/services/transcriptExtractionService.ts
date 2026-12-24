import type {
  ExtensionMessage,
  ExtractedTranscript,
  TranscriptErrorCode,
  TranscriptExtractionResponse,
  TranscriptSegment,
} from '../types/learning';
import {
  buildExtractedTranscript,
  parseManualTranscript,
  parseYouTubeJson3Transcript,
  parseYouTubeXmlTranscript,
} from '../utils/transcript';

/**
 * Typed error raised when transcript extraction or manual transcript parsing fails.
 */
export class TranscriptExtractionError extends Error {
  public readonly code: TranscriptErrorCode;

  constructor(code: TranscriptErrorCode, message: string) {
    super(message);
    this.name = 'TranscriptExtractionError';
    this.code = code;
  }
}

/**
 * Isolated service responsible for extracting YouTube transcripts from the active tab
 * and normalizing manually provided fallback transcripts.
 *
 * Limitations (documented intentionally):
 * - Relies on YouTube's client-side player caption metadata (timedtext JSON3/XML) or
 *   YouTube's open DOM transcript panel inside the user's tab.
 * - Videos with captions disabled, private/DRM-restricted streams, or YouTube markup changes
 *   may prevent automatic extraction; callers should offer the manual transcript fallback.
 * - Privacy: This service runs 100% locally in the browser and never sends transcripts to the backend.
 */
export async function extractTranscriptFromActiveTab(
  videoId: string,
  preferredLanguage?: string
): Promise<ExtractedTranscript> {
  if (!videoId.trim()) {
    throw new TranscriptExtractionError('INVALID_VIDEO', 'Invalid or missing YouTube video ID.');
  }

  if (typeof chrome === 'undefined' || !chrome.tabs?.query || !chrome.tabs?.sendMessage) {
    throw new TranscriptExtractionError(
      'CONTENT_SCRIPT_UNAVAILABLE',
      'Chrome extension tab messaging is unavailable in this environment.'
    );
  }

  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!activeTab?.id) {
    throw new TranscriptExtractionError(
      'INVALID_VIDEO',
      'Could not locate the active browser tab.'
    );
  }

  let response: TranscriptExtractionResponse;
  try {
    const message: ExtensionMessage = {
      type: 'EXTRACT_TRANSCRIPT',
      preferredLanguage,
    };
    response = (await chrome.tabs.sendMessage(
      activeTab.id,
      message
    )) as TranscriptExtractionResponse;
  } catch {
    throw new TranscriptExtractionError(
      'CONTENT_SCRIPT_UNAVAILABLE',
      'Unable to reach the YouTube page script. Refresh the YouTube tab and try again, or paste a manual transcript.'
    );
  }

  if (!response) {
    throw new TranscriptExtractionError(
      'FETCH_FAILED',
      'No response received from the YouTube page. Try refreshing the tab.'
    );
  }

  if (!response.ok) {
    throw new TranscriptExtractionError(response.code, response.message);
  }

  let segments: TranscriptSegment[];
  if (response.data.format === 'json3' && typeof response.data.payload === 'string') {
    segments = parseYouTubeJson3Transcript(response.data.payload);
  } else if (response.data.format === 'xml' && typeof response.data.payload === 'string') {
    segments = parseYouTubeXmlTranscript(response.data.payload);
  } else if (response.data.format === 'dom' && Array.isArray(response.data.payload)) {
    segments = response.data.payload;
  } else {
    segments = [];
  }

  if (segments.length === 0) {
    const isStructuredFormat = response.data.format === 'json3' || response.data.format === 'xml';
    throw new TranscriptExtractionError(
      isStructuredFormat ? 'PARSE_ERROR' : 'EMPTY_TRANSCRIPT',
      isStructuredFormat
        ? `Downloaded YouTube ${response.data.format.toUpperCase()} caption payload could not be parsed into readable segments.`
        : 'The caption track was downloaded but contained no readable text segments.'
    );
  }

  return buildExtractedTranscript({
    videoId,
    language: response.data.language,
    source: response.data.source,
    segments,
  });
}

/**
 * Parses and normalizes a user-pasted manual transcript fallback locally.
 */
export function buildManualTranscript(
  videoId: string,
  rawText: string
): ExtractedTranscript {
  const segments = parseManualTranscript(rawText);
  if (segments.length === 0) {
    throw new TranscriptExtractionError(
      'EMPTY_TRANSCRIPT',
      'Please paste non-empty transcript text before continuing.'
    );
  }

  return buildExtractedTranscript({
    videoId,
    language: 'manual',
    source: 'manual',
    segments,
  });
}
