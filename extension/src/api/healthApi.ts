import { apiGet } from './client';
import type { ApiResponse, HealthStatus } from '../types/learning';

/**
 * Queries the LearnMate Spring Boot backend health-check endpoint.
 */
export function fetchBackendHealth(
  baseUrl?: string,
  signal?: AbortSignal
): Promise<ApiResponse<HealthStatus>> {
  return apiGet<HealthStatus>('/api/v1/health', { baseUrl, signal });
}
