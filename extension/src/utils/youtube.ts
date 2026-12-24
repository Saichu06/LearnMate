/**
 * Pure helper utilities for recognizing YouTube video URLs and extracting video identifiers.
 */

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
]);

/**
 * Extracts a YouTube video ID from standard watch, shorts, embed, or youtu.be URLs.
 * Returns null if the URL is not a recognized YouTube video URL.
 */
export function extractYouTubeVideoId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (!YOUTUBE_HOSTS.has(parsed.hostname.toLowerCase())) {
      return null;
    }

    if (parsed.hostname.toLowerCase() === 'youtu.be') {
      const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
      return id || null;
    }

    if (parsed.pathname === '/watch') {
      const v = parsed.searchParams.get('v')?.trim();
      return v || null;
    }

    if (parsed.pathname.startsWith('/shorts/') || parsed.pathname.startsWith('/embed/')) {
      const segments = parsed.pathname.split('/').filter(Boolean);
      return segments[1] || null;
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Cleans the standard " - YouTube" suffix from document/tab titles.
 */
export function cleanYouTubeTitle(rawTitle: string): string {
  return rawTitle.replace(/\s*-\s*YouTube\s*$/i, '').trim() || 'Untitled YouTube Video';
}
