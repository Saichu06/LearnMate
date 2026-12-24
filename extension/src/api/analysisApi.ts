import { apiPost } from './client';
import type {
  ApiResponse,
  NoteAnalysisRequest,
  NoteAnalysisResponse,
} from '../types/learning';

/**
 * Validates that an analysis payload returned by the backend contains the minimum
 * required structured fields before it is rendered in the UI.
 */
export function isValidNoteAnalysisResponse(
  data: NoteAnalysisResponse | null | undefined
): data is NoteAnalysisResponse {
  if (!data || !data.notes || !data.categoryDetection || !data.videoMetadata || !data.analysisMetadata) {
    return false;
  }

  return (
    typeof data.notes.summary === 'string' &&
    data.notes.summary.trim().length > 0 &&
    Array.isArray(data.notes.keyConcepts) &&
    Array.isArray(data.notes.importantPoints) &&
    Array.isArray(data.notes.topicSections) &&
    typeof data.categoryDetection.primaryCategory === 'string'
  );
}

/**
 * Submits an extracted or manually provided transcript to the LearnMate backend
 * for Gemini-powered category detection and structured learning note generation.
 *
 * Privacy guarantee: Only invoked when the user explicitly clicks "Analyze Video".
 */
export function analyzeVideoNotes(
  payload: NoteAnalysisRequest,
  baseUrl?: string,
  signal?: AbortSignal
): Promise<ApiResponse<NoteAnalysisResponse>> {
  return apiPost<NoteAnalysisRequest, NoteAnalysisResponse>(
    '/api/v1/notes/analyze',
    payload,
    { baseUrl, signal }
  );
}
