import { useCallback, useEffect, useRef, useState } from 'react';
import {
  analyzeVideoNotes,
  isValidNoteAnalysisResponse,
} from '../api/analysisApi';
import { ApiClientError } from '../api/client';
import type {
  CategorySelection,
  DetectedVideo,
  ExtractedTranscript,
  NoteAnalysisRequest,
  NoteAnalysisResponse,
} from '../types/learning';

export type NoteAnalysisStatus = 'idle' | 'analyzing' | 'completed' | 'error';

export interface NoteAnalysisError {
  status: number;
  message: string;
}

export interface UseNoteAnalysisResult {
  analysisStatus: NoteAnalysisStatus;
  statusMessage: string | null;
  result: NoteAnalysisResponse | null;
  error: NoteAnalysisError | null;
  analyzeNotes: (
    video: DetectedVideo,
    transcript: ExtractedTranscript,
    categorySelection: CategorySelection
  ) => Promise<void>;
  clearAnalysis: () => void;
}

/**
 * Manages user-initiated Gemini transcript analysis, progress feedback, cancellation,
 * response validation, and error/retry state for the active YouTube video.
 */
export function useNoteAnalysis(videoId: string | null): UseNoteAnalysisResult {
  const [analysisStatus, setAnalysisStatus] = useState<NoteAnalysisStatus>('idle');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [result, setResult] = useState<NoteAnalysisResponse | null>(null);
  const [error, setError] = useState<NoteAnalysisError | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);

  // Cancel any in-flight analysis and clear stale results when navigating to a different video.
  useEffect(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setAnalysisStatus('idle');
    setStatusMessage(null);
    setResult(null);
    setError(null);
  }, [videoId]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const analyzeNotes = useCallback(
    async (
      video: DetectedVideo,
      transcript: ExtractedTranscript,
      categorySelection: CategorySelection
    ) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setAnalysisStatus('analyzing');
      setError(null);
      setStatusMessage(
        categorySelection === 'auto'
          ? 'Detecting learning category and generating structured notes with Gemini...'
          : `Generating ${categorySelection} learning notes with Gemini...`
      );

      const payload: NoteAnalysisRequest = {
        videoId: video.videoId,
        videoUrl: video.url,
        title: video.title,
        selectedCategory: categorySelection === 'auto' ? undefined : categorySelection,
        language: transcript.language,
        source: transcript.source,
        segments: transcript.segments,
      };

      try {
        const response = await analyzeVideoNotes(payload, undefined, controller.signal);

        if (!isValidNoteAnalysisResponse(response.data)) {
          setResult(null);
          setError({
            status: 502,
            message: 'Received an incomplete analysis response from the backend. Please retry.',
          });
          setAnalysisStatus('error');
          setStatusMessage(null);
          return;
        }

        setResult(response.data);
        setAnalysisStatus('completed');
        setStatusMessage(null);
      } catch (err) {
        if (controller.signal.aborted) {
          return;
        }

        setResult(null);
        setStatusMessage(null);

        if (err instanceof ApiClientError) {
          setError({
            status: err.status,
            message: err.message,
          });
        } else {
          setError({
            status: 0,
            message:
              err instanceof Error
                ? err.message
                : 'Unable to complete Gemini analysis. Please retry.',
          });
        }
        setAnalysisStatus('error');
      }
    },
    []
  );

  const clearAnalysis = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setAnalysisStatus('idle');
    setStatusMessage(null);
    setResult(null);
    setError(null);
  }, []);

  return {
    analysisStatus,
    statusMessage,
    result,
    error,
    analyzeNotes,
    clearAnalysis,
  };
}
