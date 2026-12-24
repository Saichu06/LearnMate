import { generateLearningNotesPdf } from '../pdf/pdfGenerator';
import type {
  LearningRecord,
  PdfExportResult,
  PdfGenerationConfig,
} from '../types/learning';

/**
 * Typed error raised when PDF generation or Chrome Downloads dispatch fails.
 */
export class PdfExportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PdfExportError';
  }
}

/**
 * Schedules revocation of a temporary Blob URL as soon as Chrome reports the download
 * completed or interrupted, with a 60-second safety fallback timer.
 */
function scheduleBlobUrlRevocation(objectUrl: string, downloadId: number): void {
  let revoked = false;
  const revoke = () => {
    if (revoked) return;
    revoked = true;
    URL.revokeObjectURL(objectUrl);
  };

  const fallbackTimer = globalThis.setTimeout(() => {
    if (typeof chrome !== 'undefined' && chrome.downloads?.onChanged) {
      chrome.downloads.onChanged.removeListener(onChanged);
    }
    revoke();
  }, 60_000);

  const onChanged = (delta: chrome.downloads.DownloadDelta) => {
    if (delta.id !== downloadId) return;
    const state = delta.state?.current;
    if (state === 'complete' || state === 'interrupted') {
      globalThis.clearTimeout(fallbackTimer);
      chrome.downloads.onChanged.removeListener(onChanged);
      revoke();
    }
  };

  if (typeof chrome !== 'undefined' && chrome.downloads?.onChanged) {
    chrome.downloads.onChanged.addListener(onChanged);
  }
}

/**
 * Generates a structured multi-page PDF for a {@link LearningRecord} and downloads it into
 * `LearnMate-Library/{Category}/{Subcategory}/{Title} - {Category}.pdf` using Chrome Downloads API
 * with `conflictAction: 'uniquify'` so existing files are never silently overwritten.
 */
export async function exportAndDownloadLearningPdf(
  record: LearningRecord,
  config?: Partial<PdfGenerationConfig>
): Promise<PdfExportResult> {
  let artifact;
  try {
    artifact = generateLearningNotesPdf(record, config);
  } catch (err) {
    throw new PdfExportError(
      err instanceof Error ? err.message : 'Failed to generate PDF document.'
    );
  }

  if (typeof chrome !== 'undefined' && chrome.downloads?.download) {
    const objectUrl = URL.createObjectURL(artifact.blob);
    try {
      const downloadId = await chrome.downloads.download({
        url: objectUrl,
        filename: artifact.relativePath,
        conflictAction: 'uniquify',
        saveAs: false,
      });

      scheduleBlobUrlRevocation(objectUrl, downloadId);

      return {
        filename: artifact.filename,
        relativePath: artifact.relativePath,
        pageCount: artifact.pageCount,
        downloadId,
      };
    } catch (err) {
      URL.revokeObjectURL(objectUrl);
      throw new PdfExportError(
        err instanceof Error
          ? `Chrome download failed: ${err.message}`
          : 'Failed to save PDF via Chrome Downloads API.'
      );
    }
  }

  // Fallback for standalone Vite dev preview outside Chrome Extension runtime.
  try {
    artifact.doc.save(artifact.filename);
    return {
      filename: artifact.filename,
      relativePath: artifact.relativePath,
      pageCount: artifact.pageCount,
    };
  } catch (err) {
    throw new PdfExportError(
      err instanceof Error ? err.message : 'Browser PDF download failed.'
    );
  }
}
