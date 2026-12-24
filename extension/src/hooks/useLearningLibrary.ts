import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  markRecordPdfExported,
  markRecordPdfExportFailed,
  queryLearningLibrary,
  removeLearningRecord,
  saveAnalysisToLibrary,
  saveBookmarkToLibrary,
  type SaveRecordOutcome,
} from '../services/learningLibraryService';
import { exportAndDownloadLearningPdf } from '../services/pdfDownloadService';
import type {
  DetectedVideo,
  LearningCategory,
  LearningRecord,
  LibrarySortOrder,
  NoteAnalysisResponse,
  PdfExportResult,
} from '../types/learning';

export type LibraryFilter = 'All' | LearningCategory;

export interface LibraryFeedback {
  type: 'success' | 'error';
  message: string;
}

export interface UseLearningLibraryResult {
  records: LearningRecord[];
  filteredRecords: LearningRecord[];
  searchQuery: string;
  activeFilter: LibraryFilter;
  sortOrder: LibrarySortOrder;
  isLoading: boolean;
  isSaving: boolean;
  exportingRecordId: string | null;
  error: string | null;
  feedback: LibraryFeedback | null;
  setSearchQuery: (query: string) => void;
  setActiveFilter: (filter: LibraryFilter) => void;
  setSortOrder: (order: LibrarySortOrder) => void;
  clearFeedback: () => void;
  saveAnalyzedNotes: (
    video: DetectedVideo | null,
    analysis: NoteAnalysisResponse
  ) => Promise<SaveRecordOutcome | null>;
  saveVideoBookmark: (video: DetectedVideo, category: LearningCategory) => Promise<void>;
  exportRecordPdf: (record: LearningRecord) => Promise<PdfExportResult | null>;
  removeRecord: (id: string) => Promise<void>;
}

/**
 * Manages the local LearnMate Learning Library backed by IndexedDB v2,
 * including search, category filtering, chronological sorting, deduplicated saving,
 * and organized PDF export via Chrome Downloads API.
 */
export function useLearningLibrary(): UseLearningLibraryResult {
  const [records, setRecords] = useState<LearningRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeFilter, setActiveFilter] = useState<LibraryFilter>('All');
  const [sortOrder, setSortOrder] = useState<LibrarySortOrder>('recent');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [exportingRecordId, setExportingRecordId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<LibraryFeedback | null>(null);

  const loadRecords = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const all = await queryLearningLibrary({ sortOrder: 'recent' });
      setRecords(all);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load local learning library.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  const filteredRecords = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = records.filter((record) => {
      if (activeFilter !== 'All' && record.category !== activeFilter) {
        return false;
      }
      if (query) {
        const titleMatch = record.title.toLowerCase().includes(query);
        const subMatch = (record.subcategory ?? '').toLowerCase().includes(query);
        if (!titleMatch && !subMatch) {
          return false;
        }
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const tsA = a.analyzedAt || a.updatedAt || a.createdAt;
      const tsB = b.analyzedAt || b.updatedAt || b.createdAt;
      return sortOrder === 'recent' ? tsB.localeCompare(tsA) : tsA.localeCompare(tsB);
    });
  }, [records, activeFilter, searchQuery, sortOrder]);

  const upsertLocalRecord = useCallback((record: LearningRecord) => {
    setRecords((prev) => {
      const without = prev.filter((item) => item.id !== record.id);
      return [record, ...without];
    });
  }, []);

  const saveAnalyzedNotes = useCallback(
    async (
      video: DetectedVideo | null,
      analysis: NoteAnalysisResponse
    ): Promise<SaveRecordOutcome | null> => {
      setIsSaving(true);
      setError(null);
      setFeedback(null);
      try {
        const outcome = await saveAnalysisToLibrary({ video, analysis });
        upsertLocalRecord(outcome.record);
        setFeedback({
          type: 'success',
          message: outcome.wasUpdated
            ? 'Updated existing saved notes in Learning Library.'
            : 'Saved structured notes to Learning Library.',
        });
        return outcome;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to save analyzed notes.';
        setError(msg);
        setFeedback({ type: 'error', message: msg });
        return null;
      } finally {
        setIsSaving(false);
      }
    },
    [upsertLocalRecord]
  );

  const saveVideoBookmark = useCallback(
    async (video: DetectedVideo, category: LearningCategory) => {
      setError(null);
      try {
        const outcome = await saveBookmarkToLibrary(video, category);
        upsertLocalRecord(outcome.record);
        setFeedback({
          type: 'success',
          message: outcome.wasUpdated
            ? 'Updated saved video bookmark.'
            : 'Saved video bookmark to Learning Library.',
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to save video bookmark.');
      }
    },
    [upsertLocalRecord]
  );

  const exportRecordPdf = useCallback(
    async (record: LearningRecord): Promise<PdfExportResult | null> => {
      setExportingRecordId(record.id);
      setError(null);
      setFeedback(null);
      try {
        const result = await exportAndDownloadLearningPdf(record);
        const updated = await markRecordPdfExported(record.id, result.relativePath);
        if (updated) {
          upsertLocalRecord(updated);
        }
        setFeedback({
          type: 'success',
          message: `Exported ${result.pageCount}-page PDF to ${result.relativePath}`,
        });
        return result;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to export PDF.';
        await markRecordPdfExportFailed(record.id).catch(() => undefined);
        setError(msg);
        setFeedback({ type: 'error', message: msg });
        return null;
      } finally {
        setExportingRecordId(null);
      }
    },
    [upsertLocalRecord]
  );

  const removeRecord = useCallback(async (id: string) => {
    setError(null);
    try {
      await removeLearningRecord(id);
      setRecords((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete learning record.');
    }
  }, []);

  const clearFeedback = useCallback(() => {
    setFeedback(null);
  }, []);

  return {
    records,
    filteredRecords,
    searchQuery,
    activeFilter,
    sortOrder,
    isLoading,
    isSaving,
    exportingRecordId,
    error,
    feedback,
    setSearchQuery,
    setActiveFilter,
    setSortOrder,
    clearFeedback,
    saveAnalyzedNotes,
    saveVideoBookmark,
    exportRecordPdf,
    removeRecord,
  };
}
