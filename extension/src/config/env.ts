/**
 * Environment configuration for the LearnMate Chrome Extension.
 * Values are injected at build time by Vite from VITE_* environment variables.
 */

const DEFAULT_API_BASE_URL = 'http://localhost:8080';

function normalizeBaseUrl(rawUrl: string | undefined): string {
  const trimmed = rawUrl?.trim();
  if (!trimmed) {
    return DEFAULT_API_BASE_URL;
  }
  return trimmed.replace(/\/+$/, '');
}

export const env = {
  apiBaseUrl: normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL),
} as const;
