import type { YouTubeFetchBridgeResponse } from '../types/learning';

/**
 * Strictly allowlisted YouTube fetch bridge executed inside the Manifest V3 service worker.
 *
 * Why this exists:
 * - Content scripts on `m.youtube.com` are blocked by browser CORS when fetching `www.youtube.com`
 *   watch or caption endpoints.
 * - Executing allowlisted YouTube fetches in the MV3 service worker (using the existing
 *   `*://*.youtube.com/*` host permission) avoids cross-origin content-script blocks while
 *   preventing arbitrary URL proxying.
 */

const ALLOWED_HOSTS = new Set(['www.youtube.com', 'm.youtube.com']);
const ALLOWED_PATHS = new Set(['/watch', '/api/timedtext']);
const DEFAULT_TIMEOUT_MS = 12_000;

export type UrlValidationResult =
  | { valid: true; url: URL }
  | { valid: false; reason: string };

/**
 * Validates that a requested URL targets ONLY HTTPS YouTube watch or timedtext endpoints
 * on `www.youtube.com` or `m.youtube.com`.
 */
export function validateYouTubeFetchUrl(rawUrl: unknown): UrlValidationResult {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, reason: 'Request URL is missing or empty.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, reason: 'Request URL is malformed.' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, reason: 'Only HTTPS YouTube URLs are permitted.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_HOSTS.has(host)) {
    return {
      valid: false,
      reason: `Host "${host}" is not in the YouTube allowlist (www.youtube.com, m.youtube.com).`,
    };
  }

  if (!ALLOWED_PATHS.has(parsed.pathname)) {
    return {
      valid: false,
      reason: `Path "${parsed.pathname}" is not permitted; only /watch and /api/timedtext are allowed.`,
    };
  }

  return { valid: true, url: parsed };
}

/**
 * Handles validated `FETCH_YOUTUBE_RESOURCE` messages from the YouTube content script.
 * Returns structured diagnostics distinguishing request construction, network/CORS, timeout,
 * HTTP error, and empty 200 responses without logging sensitive headers or cookies.
 */
export async function handleYouTubeFetchMessage(
  message: unknown,
  options: { timeoutMs?: number } = {}
): Promise<YouTubeFetchBridgeResponse> {
  if (
    !message ||
    typeof message !== 'object' ||
    (message as { type?: unknown }).type !== 'FETCH_YOUTUBE_RESOURCE'
  ) {
    return {
      ok: false,
      status: 0,
      contentType: '',
      body: '',
      errorKind: 'REQUEST_CONSTRUCTION_ERROR',
      errorMessage: 'Invalid message payload for YouTube fetch bridge.',
    };
  }

  const rawUrl = (message as { url?: unknown }).url;
  const rawAccept = (message as { accept?: unknown }).accept;

  const validation = validateYouTubeFetchUrl(rawUrl);
  if (!validation.valid) {
    console.warn('[LearnMate][SW] Rejected YouTube fetch:', validation.reason);
    return {
      ok: false,
      status: 0,
      contentType: '',
      body: '',
      errorKind: 'REQUEST_CONSTRUCTION_ERROR',
      errorMessage: validation.reason,
    };
  }

  const targetUrl = validation.url;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);

  const headers: Record<string, string> = {};
  if (typeof rawAccept === 'string' && rawAccept.trim()) {
    headers.Accept = rawAccept.trim();
  }

  try {
    const response = await fetch(targetUrl.toString(), {
      method: 'GET',
      credentials: 'include',
      headers,
      signal: controller.signal,
    });

    const contentType = response.headers.get('content-type') ?? '';
    const body = await response.text();

    console.info(
      `[LearnMate][SW] Fetch ${targetUrl.hostname}${targetUrl.pathname} -> HTTP ${response.status} (${body.length} bytes)`
    );

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        contentType,
        body: '',
        errorKind: 'HTTP_ERROR',
        errorMessage: `YouTube returned HTTP ${response.status} for ${targetUrl.pathname}.`,
      };
    }

    if (!body.trim()) {
      return {
        ok: false,
        status: response.status,
        contentType,
        body: '',
        errorKind: 'EMPTY_RESPONSE',
        errorMessage:
          'YouTube returned an empty HTTP 200 response (common when PO-token / anti-bot protection restricts direct timedtext downloads).',
      };
    }

    return {
      ok: true,
      status: response.status,
      contentType,
      body,
    };
  } catch (err) {
    if (controller.signal.aborted) {
      console.warn(`[LearnMate][SW] Fetch timed out for ${targetUrl.hostname}${targetUrl.pathname}`);
      return {
        ok: false,
        status: 0,
        contentType: '',
        body: '',
        errorKind: 'TIMEOUT',
        errorMessage: `YouTube request timed out after ${timeoutMs}ms.`,
      };
    }

    console.warn(
      `[LearnMate][SW] Network/CORS error for ${targetUrl.hostname}${targetUrl.pathname}`
    );
    return {
      ok: false,
      status: 0,
      contentType: '',
      body: '',
      errorKind: 'NETWORK_OR_CORS_ERROR',
      errorMessage:
        err instanceof Error ? err.message : 'Network or CORS error while contacting YouTube.',
    };
  } finally {
    globalThis.clearTimeout(timer);
  }
}
