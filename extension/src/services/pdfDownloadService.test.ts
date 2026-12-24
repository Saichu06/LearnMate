import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LearningRecord } from '../types/learning';
import { exportAndDownloadLearningPdf, PdfExportError } from './pdfDownloadService';

const SAMPLE_RECORD: LearningRecord = {
  id: 'dl-1',
  videoId: 'abc123XYZ',
  title: 'Binary Search Explained',
  url: 'https://www.youtube.com/watch?v=abc123XYZ',
  category: 'DSA',
  subcategory: 'Binary Search',
  summary: 'Divides the sorted search space in half each step.',
  createdAt: '2026-12-15T12:00:00Z',
  updatedAt: '2026-12-15T12:00:00Z',
};

describe('pdfDownloadService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('uses chrome.downloads.download with conflictAction uniquify and revokes Blob URL on complete', async () => {
    let onChangedListener: ((delta: chrome.downloads.DownloadDelta) => void) | null = null;
    const downloadMock = vi.fn().mockResolvedValue(42);
    const addListenerMock = vi.fn((fn) => {
      onChangedListener = fn;
    });
    const removeListenerMock = vi.fn();

    vi.stubGlobal('chrome', {
      downloads: {
        download: downloadMock,
        onChanged: {
          addListener: addListenerMock,
          removeListener: removeListenerMock,
        },
      },
    });

    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-pdf-url');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);

    const result = await exportAndDownloadLearningPdf(SAMPLE_RECORD);

    expect(createUrlSpy).toHaveBeenCalledTimes(1);
    expect(downloadMock).toHaveBeenCalledWith({
      url: 'blob:mock-pdf-url',
      filename: 'LearnMate-Library/DSA/Binary Search/Binary Search Explained - DSA.pdf',
      conflictAction: 'uniquify',
      saveAs: false,
    });
    expect(result.downloadId).toBe(42);
    expect(result.pageCount).toBe(1);

    // Trigger Chrome download completion event and verify Blob URL is revoked & listener removed
    expect(onChangedListener).not.toBeNull();
    onChangedListener!({ id: 42, state: { current: 'complete', previous: 'in_progress' } });
    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:mock-pdf-url');
    expect(removeListenerMock).toHaveBeenCalledTimes(1);
  });

  it('revokes Blob URL immediately and throws PdfExportError when chrome.downloads.download fails', async () => {
    vi.stubGlobal('chrome', {
      downloads: {
        download: vi.fn().mockRejectedValue(new Error('Disk full')),
        onChanged: {
          addListener: vi.fn(),
          removeListener: vi.fn(),
        },
      },
    });

    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-fail-url');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);

    await expect(exportAndDownloadLearningPdf(SAMPLE_RECORD)).rejects.toThrow(PdfExportError);
    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:mock-fail-url');
  });
});
