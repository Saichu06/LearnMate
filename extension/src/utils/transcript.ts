import type {
  ExtractedTranscript,
  TranscriptSegment,
  TranscriptSource,
} from '../types/learning';

/**
 * Pure transcript parsing, timestamp conversion, normalization, and chronological ordering utilities.
 * Shared by the side panel transcript extraction service, manual transcript fallback, and unit tests.
 */

const HTML_ENTITY_MAP: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
};

/**
 * Decodes common HTML/XML entities found in YouTube caption tracks.
 */
export function decodeHtmlEntities(raw: string): string {
  return raw
    .replace(/&(?:amp|lt|gt|quot|apos|nbsp|#39);/gi, (match) => {
      return HTML_ENTITY_MAP[match.toLowerCase()] ?? match;
    })
    .replace(/&#(\d+);/g, (_match, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_match, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    });
}

function normalizeWhitespace(raw: string): string {
  return decodeHtmlEntities(raw).replace(/\s+/g, ' ').trim();
}

function roundSeconds(value: number): number {
  return Math.round(Math.max(0, value) * 1000) / 1000;
}

/**
 * Parses a timestamp string (`MM:SS`, `H:MM:SS`, or `MM:SS.mmm`) into seconds.
 * Returns null if the timestamp is invalid.
 */
export function parseTimestampToSeconds(raw: string): number | null {
  const cleaned = raw.trim().replace(/^\[|\]$/g, '');
  const match = cleaned.match(/^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?$/);
  if (!match) {
    return null;
  }

  const hours = match[1] ? Number.parseInt(match[1], 10) : 0;
  const minutes = Number.parseInt(match[2], 10);
  const seconds = Number.parseInt(match[3], 10);
  const millis = match[4] ? Number.parseInt(match[4].padEnd(3, '0'), 10) : 0;

  if (seconds >= 60 || (match[1] && minutes >= 60)) {
    return null;
  }

  return roundSeconds(hours * 3600 + minutes * 60 + seconds + millis / 1000);
}

/**
 * Formats seconds into `MM:SS` (or `H:MM:SS` for videos 1 hour or longer).
 */
export function formatSecondsToTimestamp(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Normalizes segment text, drops empty entries, and sorts segments chronologically by startSeconds.
 */
export function normalizeTranscriptSegments(segments: TranscriptSegment[]): TranscriptSegment[] {
  return segments
    .map((seg) => ({
      startSeconds: roundSeconds(seg.startSeconds),
      durationSeconds: roundSeconds(seg.durationSeconds || 0),
      text: normalizeWhitespace(seg.text),
    }))
    .filter((seg) => seg.text.length > 0)
    .sort((a, b) => a.startSeconds - b.startSeconds);
}

interface Json3Event {
  tStartMs?: number;
  dDurationMs?: number;
  segs?: Array<{ utf8?: string }>;
}

interface Json3Payload {
  events?: Json3Event[];
}

/**
 * Parses YouTube timedtext `fmt=json3` payloads into chronologically ordered transcript segments.
 */
export function parseYouTubeJson3Transcript(rawJson: string): TranscriptSegment[] {
  if (!rawJson.trim()) {
    return [];
  }

  let parsed: Json3Payload;
  try {
    parsed = JSON.parse(rawJson) as Json3Payload;
  } catch {
    return [];
  }

  if (!Array.isArray(parsed.events)) {
    return [];
  }

  const segments: TranscriptSegment[] = [];
  for (const event of parsed.events) {
    if (!Array.isArray(event.segs) || typeof event.tStartMs !== 'number') {
      continue;
    }

    const joined = event.segs
      .map((s) => s.utf8 ?? '')
      .join('')
      .replace(/\n/g, ' ');

    const text = normalizeWhitespace(joined);
    if (!text) {
      continue;
    }

    segments.push({
      startSeconds: roundSeconds(event.tStartMs / 1000),
      durationSeconds: roundSeconds((event.dDurationMs ?? 0) / 1000),
      text,
    });
  }

  return normalizeTranscriptSegments(segments);
}

/**
 * Parses YouTube timedtext XML (`<text start="..." dur="...">`) into ordered transcript segments.
 */
export function parseYouTubeXmlTranscript(rawXml: string): TranscriptSegment[] {
  if (!rawXml.trim()) {
    return [];
  }

  const segments: TranscriptSegment[] = [];
  const tagRegex = /<text\b([^>]*)>([\s\S]*?)<\/text>/gi;
  let match: RegExpExecArray | null;

  while ((match = tagRegex.exec(rawXml)) !== null) {
    const attrs = match[1] ?? '';
    const innerText = match[2] ?? '';

    const startMatch = attrs.match(/\bstart="([^"]+)"/i);
    const durMatch = attrs.match(/\bdur="([^"]+)"/i);

    const startSeconds = startMatch ? Number.parseFloat(startMatch[1]) : Number.NaN;
    const durationSeconds = durMatch ? Number.parseFloat(durMatch[1]) : 0;

    if (!Number.isFinite(startSeconds) || startSeconds < 0) {
      continue;
    }

    const text = normalizeWhitespace(innerText.replace(/<[^>]+>/g, ' '));
    if (!text) {
      continue;
    }

    segments.push({
      startSeconds: roundSeconds(startSeconds),
      durationSeconds: Number.isFinite(durationSeconds) && durationSeconds > 0 ? roundSeconds(durationSeconds) : 0,
      text,
    });
  }

  return normalizeTranscriptSegments(segments);
}

/**
 * Parses a manually pasted transcript into ordered segments.
 * Supports:
 * 1. Inline timestamped lines: `[01:23] Text`, `01:23 Text`, `1:02:03 - Text`
 * 2. YouTube transcript copy-paste format (timestamp on one line, caption text on the next line)
 * 3. Plain text without timestamps (assigned sequential 0s start or paragraph segments)
 */
export function parseManualTranscript(rawText: string): TranscriptSegment[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    return [];
  }

  const segments: TranscriptSegment[] = [];
  let pendingTimestamp: number | null = null;

  for (const line of lines) {
    // Case 1: Standalone timestamp line (common when copying directly from YouTube's transcript panel)
    const standaloneTs = parseTimestampToSeconds(line);
    if (standaloneTs !== null) {
      pendingTimestamp = standaloneTs;
      continue;
    }

    // Case 2: Inline timestamp prefix like "[02:15] Hello" or "02:15 - Hello"
    const inlineMatch = line.match(
      /^\[?((?:\d{1,2}:)?\d{1,2}:\d{2}(?:\.\d{1,3})?)\]?\s*(?:[-–—:]\s*)?(.+)$/
    );
    if (inlineMatch) {
      const ts = parseTimestampToSeconds(inlineMatch[1]);
      const text = normalizeWhitespace(inlineMatch[2]);
      if (ts !== null && text) {
        segments.push({ startSeconds: ts, durationSeconds: 0, text });
        pendingTimestamp = null;
        continue;
      }
    }

    // Case 3: Text following a standalone timestamp line
    const cleanedText = normalizeWhitespace(line);
    if (!cleanedText) {
      continue;
    }

    if (pendingTimestamp !== null) {
      segments.push({
        startSeconds: pendingTimestamp,
        durationSeconds: 0,
        text: cleanedText,
      });
      pendingTimestamp = null;
    } else {
      segments.push({
        startSeconds: 0,
        durationSeconds: 0,
        text: cleanedText,
      });
    }
  }

  return normalizeTranscriptSegments(segments);
}

/**
 * Builds a complete {@link ExtractedTranscript} aggregate from normalized segments.
 * Throws an Error if no non-empty segments are present.
 */
export function buildExtractedTranscript(params: {
  videoId: string;
  language: string;
  source: TranscriptSource;
  segments: TranscriptSegment[];
}): ExtractedTranscript {
  const normalized = normalizeTranscriptSegments(params.segments);
  if (normalized.length === 0) {
    throw new Error('Transcript is empty after normalization.');
  }

  let totalDurationSeconds = 0;
  for (const seg of normalized) {
    const end = seg.startSeconds + (seg.durationSeconds || 0);
    if (end > totalDurationSeconds) {
      totalDurationSeconds = end;
    }
  }

  const fullText = normalized.map((seg) => seg.text).join(' ');
  const wordCount = fullText ? fullText.split(/\s+/).length : 0;

  return {
    videoId: params.videoId,
    language: params.language || 'unknown',
    source: params.source,
    segments: normalized,
    fullText,
    totalDurationSeconds: roundSeconds(totalDurationSeconds),
    wordCount,
    extractedAt: new Date().toISOString(),
  };
}
