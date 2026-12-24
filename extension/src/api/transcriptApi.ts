import { apiPost } from './client';
import type {
  ApiResponse,
  TranscriptValidationRequest,
  TranscriptValidationResponse,
} from '../types/learning';

/**
 * Submits a transcript to the backend for server-side validation and normalization.
 * Privacy note: Never invoked automatically during extraction; only called when the user
 * explicitly triggers server-side preparation or future AI analysis.
 */
export function validateTranscriptOnBackend(
  payload: TranscriptValidationRequest,
  baseUrl?: string,
  signal?: AbortSignal
): Promise<ApiResponse<TranscriptValidationResponse>> {
  return apiPost<TranscriptValidationRequest, TranscriptValidationResponse>(
    '/api/v1/transcripts/validate',
    payload,
    { baseUrl, signal }
  );
}
