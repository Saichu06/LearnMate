import { LEARNING_CATEGORIES, type LearningCategory } from '../types/learning';
import { parseTimestampToSeconds } from '../utils/transcript';
import { extractYouTubeVideoId } from '../utils/youtube';

/**
 * Pure formatting, filename sanitization, URL validation, and Unicode normalization helpers
 * for the LearnMate PDF generation engine and Chrome Downloads organizer.
 */

const INVALID_FS_CHARS = /[<>:"/\\|?*\x00-\x1F]+/g;
const MAX_SEGMENT_LENGTH = 80;

/**
 * Sanitizes a single filesystem path segment (folder name or file stem),
 * removing characters forbidden on Windows/macOS/Linux and collapsing whitespace.
 */
export function sanitizeFileSegment(
  raw: string | null | undefined,
  fallback: string = 'Untitled'
): string {
  const cleaned = (raw ?? '')
    .replace(INVALID_FS_CHARS, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .slice(0, MAX_SEGMENT_LENGTH)
    .trim();

  return cleaned || fallback;
}

/**
 * Normalizes an incoming category label to a supported {@link LearningCategory},
 * falling back to `'Other'` when missing or unrecognized.
 */
export function resolveCategoryFolder(rawCategory: string | null | undefined): LearningCategory {
  if (!rawCategory) {
    return 'Other';
  }
  const trimmed = rawCategory.trim();
  if (trimmed.toLowerCase() === 'data structures and algorithms') {
    return 'DSA';
  }
  const match = LEARNING_CATEGORIES.find(
    (cat) => cat.toLowerCase() === trimmed.toLowerCase()
  );
  return match ?? 'Other';
}

export interface PdfPathResult {
  categoryFolder: string;
  subcategoryFolder: string;
  filename: string;
  relativePath: string;
}

/**
 * Builds the organized Chrome Downloads relative path:
 * `LearnMate-Library/{Category}/{Subcategory}/{Title} - {Category}.pdf`
 */
export function buildPdfRelativePath(params: {
  title: string;
  category?: string | null;
  subcategory?: string | null;
}): PdfPathResult {
  const resolvedCategory = resolveCategoryFolder(params.category);
  const categoryFolder = sanitizeFileSegment(resolvedCategory, 'Other');
  const rawSub = params.subcategory?.trim();
  const subcategoryFolder =
    !rawSub || rawSub.toLowerCase() === 'user-selected'
      ? 'General'
      : sanitizeFileSegment(rawSub, 'General');

  const safeTitle = sanitizeFileSegment(params.title, 'Study Notes');
  const filename = `${safeTitle} - ${categoryFolder}.pdf`;
  const relativePath = `LearnMate-Library/${categoryFolder}/${subcategoryFolder}/${filename}`;

  return {
    categoryFolder,
    subcategoryFolder,
    filename,
    relativePath,
  };
}

/**
 * Builds a clickable YouTube URL jumping directly to a specific timestamp (`&t=<seconds>s`).
 * Returns null if the video URL is not a valid YouTube video URL or timestamp cannot be resolved.
 */
export function buildYouTubeTimestampUrl(
  videoUrl: string,
  startSeconds?: number | null,
  timestampText?: string | null
): string | null {
  const videoId = extractYouTubeVideoId(videoUrl);
  if (!videoId) {
    return null;
  }

  let resolvedSeconds: number | null =
    typeof startSeconds === 'number' && Number.isFinite(startSeconds) && startSeconds >= 0
      ? Math.floor(startSeconds)
      : null;

  if (resolvedSeconds === null && timestampText) {
    const parsed = parseTimestampToSeconds(timestampText);
    if (parsed !== null) {
      resolvedSeconds = Math.floor(parsed);
    }
  }

  if (resolvedSeconds === null) {
    return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
  }

  return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&t=${resolvedSeconds}s`;
}

/**
 * Extracts a valid HTTP(S) URL from a reference string, returning null when no valid URL exists.
 * Ensures PDF external references are clickable ONLY when valid URLs are present.
 */
export function extractValidHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  const urlMatch = trimmed.match(/https?:\/\/[^\s)>"']+/i);
  if (!urlMatch) {
    return null;
  }

  try {
    const parsed = new URL(urlMatch[0]);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Normalizes common Unicode punctuation and math symbols so jsPDF's built-in Helvetica/Courier
 * fonts render clean, readable typography without garbled glyph substitutions.
 */
export function sanitizePdfText(raw: string | null | undefined): string {
  if (!raw) {
    return '';
  }

  return raw
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '-')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/\u2194/g, '<->')
    .replace(/\u2264/g, '<=')
    .replace(/\u2265/g, '>=')
    .replace(/\u2260/g, '!=')
    .replace(/\u00D7/g, 'x')
    .replace(/\u00F7/g, '/')
    .replace(/\u0398/g, 'Theta')
    .replace(/\u03A9/g, 'Omega')
    .replace(/\u03B8/g, 'theta')
    .replace(/\u00A0/g, ' ')
    .replace(/\r\n/g, '\n');
}
