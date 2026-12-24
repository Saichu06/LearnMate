import { env } from '../config/env';
import type { ApiErrorResponse, ApiResponse } from '../types/learning';

/**
 * Custom error thrown when an HTTP request to the LearnMate backend fails.
 */
export class ApiClientError extends Error {
  public readonly status: number;
  public readonly details?: ApiErrorResponse;

  constructor(message: string, status: number, details?: ApiErrorResponse) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.details = details;
  }
}

export interface RequestOptions {
  baseUrl?: string;
  signal?: AbortSignal;
}

async function executeRequest<T>(
  method: 'GET' | 'POST',
  path: string,
  body: unknown,
  options: RequestOptions = {}
): Promise<ApiResponse<T>> {
  const baseUrl = (options.baseUrl ?? env.apiBaseUrl).replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${baseUrl}${normalizedPath}`;

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (method === 'POST') {
    headers['Content-Type'] = 'application/json';
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: method === 'POST' ? JSON.stringify(body) : undefined,
      signal: options.signal,
    });
  } catch (error) {
    throw new ApiClientError(
      error instanceof Error ? error.message : 'Unable to reach LearnMate backend',
      0
    );
  }

  const contentType = response.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json');

  if (!response.ok) {
    const errorPayload = isJson ? ((await response.json()) as ApiErrorResponse) : undefined;
    throw new ApiClientError(
      errorPayload?.message ?? `Request failed with HTTP ${response.status}`,
      response.status,
      errorPayload
    );
  }

  if (!isJson) {
    throw new ApiClientError('Unexpected non-JSON response from backend', response.status);
  }

  return (await response.json()) as ApiResponse<T>;
}

/**
 * Performs a typed GET request against the LearnMate backend API and unwraps {@link ApiResponse}.
 */
export function apiGet<T>(path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
  return executeRequest<T>('GET', path, undefined, options);
}

/**
 * Performs a typed POST request with a JSON body against the LearnMate backend API.
 */
export function apiPost<TRequest, TResponse>(
  path: string,
  body: TRequest,
  options: RequestOptions = {}
): Promise<ApiResponse<TResponse>> {
  return executeRequest<TResponse>('POST', path, body, options);
}
