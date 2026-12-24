import { useCallback, useEffect, useState } from 'react';
import {
  buildManualTranscript,
  extractTranscriptFromActiveTab,
  TranscriptExtractionError,
} from '../services/transcriptExtractionService';
import type {
  DetectedVideo,
  ExtractedTranscript,
  TranscriptErrorCode,
} from '../types/learning';

export type TranscriptExtractionStatus = 'idle' | 'extracting' | 'extracted' | 'error';

export interface TranscriptErrorState {
  code: TranscriptErrorCode;
  message: string;
}

export interface UseTranscriptResult {
  extractionStatus: TranscriptExtractionStatus;
  transcript: ExtractedTranscript | null;
  error: TranscriptErrorState | null;
  selectedLanguage: string;
  setSelectedLanguage: (languageCode: string) => void;
  extractTranscript: () => Promise<void>;
  retryExtraction: () => Promise<void>;
  applyManualTranscript: (rawText: string) => boolean;
  clearTranscript: () => void;
}

/**
 * Manages client-side YouTube transcript extraction, error/retry state, and manual fallback
 * for the currently detected video. Automatically resets when the user navigates to another video.
 */
export function useTranscript(video: DetectedVideo | null): UseTranscriptResult {
  const [extractionStatus, setExtractionStatus] = useState<TranscriptExtractionStatus>('idle');
  const [transcript, setTranscript] = useState<ExtractedTranscript | null>(null);
  const [error, setError] = useState<TranscriptErrorState | null>(null);
  const [selectedLanguage, setSelectedLanguage] = useState<string>('');

  const videoId = video?.videoId ?? null;

  // Reset transcript state whenever the active YouTube video changes.
  useEffect(() => {
    setExtractionStatus('idle');
    setTranscript(null);
    setError(null);
    setSelectedLanguage('');
  }, [videoId]);

  const extractTranscript = useCallback(async () => {
    if (!video || !video.videoId) {
      setError({
        code: 'INVALID_VIDEO',
        message: 'Open a YouTube video before extracting a transcript.',
      });
      setExtractionStatus('error');
      return;
    }

    if (!video.isAvailable) {
      setError({
        code: 'VIDEO_UNAVAILABLE',
        message: video.availabilityReason || 'This YouTube video is unavailable.',
      });
      setExtractionStatus('error');
      return;
    }

    setExtractionStatus('extracting');
    setError(null);

    try {
      const extracted = await extractTranscriptFromActiveTab(
        video.videoId,
        selectedLanguage || undefined
      );
      setTranscript(extracted);
      setExtractionStatus('extracted');
    } catch (err) {
      setTranscript(null);
      if (err instanceof TranscriptExtractionError) {
        setError({ code: err.code, message: err.message });
      } else {
        setError({
          code: 'FETCH_FAILED',
          message:
            err instanceof Error
              ? err.message
              : 'An unexpected error occurred while extracting the transcript.',
        });
      }
      setExtractionStatus('error');
    }
  }, [video, selectedLanguage]);

  const retryExtraction = useCallback(async () => {
    await extractTranscript();
  }, [extractTranscript]);

  const applyManualTranscript = useCallback(
    (rawText: string): boolean => {
      if (!video?.videoId) {
        setError({
          code: 'INVALID_VIDEO',
          message: 'Open a YouTube video before applying a manual transcript.',
        });
        setExtractionStatus('error');
        return false;
      }

      try {
        const manual = buildManualTranscript(video.videoId, rawText);
        setTranscript(manual);
        setError(null);
        setExtractionStatus('extracted');
        return true;
      } catch (err) {
        setTranscript(null);
        if (err instanceof TranscriptExtractionError) {
          setError({ code: err.code, message: err.message });
        } else {
          setError({
            code: 'EMPTY_TRANSCRIPT',
            message: 'Unable to parse the manual transcript text.',
          });
        }
        setExtractionStatus('error');
        return false;
      }
    },
    [video]
  );

  const clearTranscript = useCallback(() => {
    setTranscript(null);
    setError(null);
    setExtractionStatus('idle');
  }, []);

  return {
    extractionStatus,
    transcript,
    error,
    selectedLanguage,
    setSelectedLanguage,
    extractTranscript,
    retryExtraction,
    applyManualTranscript,
    clearTranscript,
  };
}
