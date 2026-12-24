import {
  deleteRecordById,
  findRecordByVideoIdAndCategory,
  getAllRecords,
  getRecordById,
  putRecord,
} from '../storage/learningRecordRepository';
import { DB_NAME } from '../storage/indexedDb';
import type {
  DetectedVideo,
  LearningCategory,
  LearningRecord,
  LibraryQueryOptions,
  NoteAnalysisResponse,
} from '../types/learning';

export interface SaveRecordOutcome {
  record: LearningRecord;
  wasUpdated: boolean;
}

function getEffectiveSortTimestamp(record: LearningRecord): string {
  return record.analyzedAt || record.updatedAt || record.createdAt;
}

/**
 * High-level business service for managing the local LearnMate Learning Library.
 * Handles deduplication (by videoId + category), structured analysis persistence,
 * search, filtering, chronological sorting, and PDF export status tracking.
 */

export async function saveAnalysisToLibrary(
  params: {
    video: DetectedVideo | null;
    analysis: NoteAnalysisResponse;
  },
  dbName: string = DB_NAME
): Promise<SaveRecordOutcome> {
  const { video, analysis } = params;
  const videoId = analysis.videoMetadata.videoId;
  const category = analysis.categoryDetection.primaryCategory;
  const now = new Date().toISOString();

  // Prevent unnecessary duplicates: update existing record for the same video + category
  const existing = await findRecordByVideoIdAndCategory(videoId, category, dbName);

  const record: LearningRecord = {
    id: existing?.id ?? `${videoId}-${category.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`,
    videoId,
    title: analysis.videoMetadata.title || video?.title || 'Untitled YouTube Video',
    url: analysis.videoMetadata.videoUrl || video?.url || '',
    channelName: video?.channelName ?? existing?.channelName,
    category,
    subcategory: analysis.categoryDetection.subcategory || 'General',
    secondaryCategories: analysis.categoryDetection.secondaryCategories ?? [],
    summary: analysis.notes.summary,
    analysis,
    transcriptMetadata: {
      language: analysis.videoMetadata.language,
      source: analysis.videoMetadata.source,
      totalDurationSeconds: analysis.videoMetadata.totalDurationSeconds,
      formattedDuration: analysis.videoMetadata.formattedDuration,
      segmentCount: analysis.videoMetadata.segmentCount,
      wordCount: analysis.videoMetadata.wordCount,
    },
    analyzedAt: analysis.analysisMetadata.analyzedAt || now,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    pdfExportStatus: existing?.pdfExportStatus ?? 'not_exported',
    lastExportedAt: existing?.lastExportedAt,
    lastExportPath: existing?.lastExportPath,
  };

  await putRecord(record, dbName);
  return { record, wasUpdated: Boolean(existing) };
}

export async function saveBookmarkToLibrary(
  video: DetectedVideo,
  category: LearningCategory,
  dbName: string = DB_NAME
): Promise<SaveRecordOutcome> {
  const now = new Date().toISOString();
  const existing = await findRecordByVideoIdAndCategory(video.videoId, category, dbName);

  const record: LearningRecord = {
    id: existing?.id ?? `${video.videoId}-${Date.now()}`,
    videoId: video.videoId,
    title: video.title,
    url: video.url,
    channelName: video.channelName ?? existing?.channelName,
    category,
    subcategory: existing?.subcategory ?? 'General',
    secondaryCategories: existing?.secondaryCategories ?? [],
    summary:
      existing?.summary ??
      'Saved locally. Run Gemini analysis to populate structured learning notes.',
    analysis: existing?.analysis,
    transcriptMetadata: existing?.transcriptMetadata,
    analyzedAt: existing?.analyzedAt ?? now,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    pdfExportStatus: existing?.pdfExportStatus ?? 'not_exported',
    lastExportedAt: existing?.lastExportedAt,
    lastExportPath: existing?.lastExportPath,
  };

  await putRecord(record, dbName);
  return { record, wasUpdated: Boolean(existing) };
}

export async function queryLearningLibrary(
  options: LibraryQueryOptions = {},
  dbName: string = DB_NAME
): Promise<LearningRecord[]> {
  const all = await getAllRecords(dbName);
  const normalizedSearch = options.searchQuery?.trim().toLowerCase() ?? '';
  const normalizedSub = options.subcategory?.trim().toLowerCase() ?? '';
  const sortOrder = options.sortOrder ?? 'recent';

  const filtered = all.filter((record) => {
    if (options.category && options.category !== 'All' && record.category !== options.category) {
      return false;
    }
    if (
      normalizedSub &&
      (record.subcategory ?? '').trim().toLowerCase() !== normalizedSub
    ) {
      return false;
    }
    if (normalizedSearch) {
      const titleMatch = record.title.toLowerCase().includes(normalizedSearch);
      const subMatch = (record.subcategory ?? '').toLowerCase().includes(normalizedSearch);
      if (!titleMatch && !subMatch) {
        return false;
      }
    }
    return true;
  });

  filtered.sort((a, b) => {
    const tsA = getEffectiveSortTimestamp(a);
    const tsB = getEffectiveSortTimestamp(b);
    return sortOrder === 'recent' ? tsB.localeCompare(tsA) : tsA.localeCompare(tsB);
  });

  return filtered;
}

export async function retrieveLearningRecord(
  id: string,
  dbName: string = DB_NAME
): Promise<LearningRecord | null> {
  return getRecordById(id, dbName);
}

export async function updateLearningRecord(
  record: LearningRecord,
  dbName: string = DB_NAME
): Promise<LearningRecord> {
  const updated: LearningRecord = {
    ...record,
    updatedAt: new Date().toISOString(),
  };
  return putRecord(updated, dbName);
}

export async function markRecordPdfExported(
  id: string,
  exportPath: string,
  dbName: string = DB_NAME
): Promise<LearningRecord | null> {
  const existing = await getRecordById(id, dbName);
  if (!existing) {
    return null;
  }
  const now = new Date().toISOString();
  const updated: LearningRecord = {
    ...existing,
    pdfExportStatus: 'exported',
    lastExportedAt: now,
    lastExportPath: exportPath,
    updatedAt: now,
  };
  return putRecord(updated, dbName);
}

export async function markRecordPdfExportFailed(
  id: string,
  dbName: string = DB_NAME
): Promise<LearningRecord | null> {
  const existing = await getRecordById(id, dbName);
  if (!existing) {
    return null;
  }
  const updated: LearningRecord = {
    ...existing,
    pdfExportStatus: 'failed',
    updatedAt: new Date().toISOString(),
  };
  return putRecord(updated, dbName);
}

export async function removeLearningRecord(
  id: string,
  dbName: string = DB_NAME
): Promise<void> {
  await deleteRecordById(id, dbName);
}
