import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import {
  markRecordPdfExported,
  queryLearningLibrary,
  removeLearningRecord,
  retrieveLearningRecord,
  saveAnalysisToLibrary,
  updateLearningRecord,
} from '../services/learningLibraryService';
import type { DetectedVideo, NoteAnalysisResponse } from '../types/learning';
import { LEARNING_RECORDS_STORE, openLearnMateDatabase } from './indexedDb';

function makeDbName(suffix: string): string {
  return `learnmate_test_${suffix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function makeSampleAnalysis(overrides: {
  videoId: string;
  title: string;
  category: NoteAnalysisResponse['categoryDetection']['primaryCategory'];
  subcategory: string;
  analyzedAt: string;
}): NoteAnalysisResponse {
  return {
    videoMetadata: {
      videoId: overrides.videoId,
      title: overrides.title,
      videoUrl: `https://www.youtube.com/watch?v=${overrides.videoId}`,
      language: 'en',
      source: 'youtube_captions',
      totalDurationSeconds: 600,
      formattedDuration: '10:00',
      segmentCount: 45,
      wordCount: 950,
    },
    categoryDetection: {
      primaryCategory: overrides.category,
      subcategory: overrides.subcategory,
      secondaryCategories: [],
      explanation: 'Classified from transcript.',
      confidenceScore: 0.92,
      uncertain: false,
      userSelected: false,
    },
    notes: {
      summary: `Summary for ${overrides.title}`,
      keyConcepts: [{ name: 'Core Concept', explanation: 'Explained clearly', groundedInTranscript: true }],
      importantPoints: ['Key takeaway 1'],
      topicSections: [{ heading: 'Algorithms', items: ['Step 1'] }],
      examples: [],
      importantTimestamps: [],
      relatedReferences: [],
      revisionQuestions: [],
      supplementaryExplanations: [],
    },
    analysisMetadata: {
      model: 'gemini-2.5-flash',
      promptTemplate: 'dsa-v1',
      chunkCount: 1,
      cached: false,
      processingTimeMs: 500,
      analyzedAt: overrides.analyzedAt,
    },
  };
}

describe('IndexedDB v2 and LearningLibraryService', () => {
  it('initializes IndexedDB v2 with expected object store and indexes', async () => {
    const dbName = makeDbName('init');
    const db = await openLearnMateDatabase(dbName);
    expect(db.version).toBe(2);
    expect(db.objectStoreNames.contains(LEARNING_RECORDS_STORE)).toBe(true);

    const tx = db.transaction(LEARNING_RECORDS_STORE, 'readonly');
    const store = tx.objectStore(LEARNING_RECORDS_STORE);
    expect(store.indexNames.contains('category')).toBe(true);
    expect(store.indexNames.contains('subcategory')).toBe(true);
    expect(store.indexNames.contains('videoId')).toBe(true);
    expect(store.indexNames.contains('analyzedAt')).toBe(true);
    expect(store.indexNames.contains('createdAt')).toBe(true);
    db.close();
  });

  it('saves, retrieves, updates, tracks PDF export status, and deletes learning records', async () => {
    const dbName = makeDbName('crud');
    const video: DetectedVideo = {
      videoId: 'vidCrud123',
      title: 'Binary Search Explained',
      url: 'https://www.youtube.com/watch?v=vidCrud123',
      channelName: 'Algo Academy',
      isAvailable: true,
      transcriptAvailability: 'available',
      detectedAt: '2026-12-15T10:00:00Z',
    };

    const analysis = makeSampleAnalysis({
      videoId: 'vidCrud123',
      title: 'Binary Search Explained',
      category: 'DSA',
      subcategory: 'Binary Search',
      analyzedAt: '2026-12-15T10:05:00Z',
    });

    const saved = await saveAnalysisToLibrary({ video, analysis }, dbName);
    expect(saved.wasUpdated).toBe(false);
    expect(saved.record.channelName).toBe('Algo Academy');
    expect(saved.record.transcriptMetadata?.wordCount).toBe(950);

    const fetched = await retrieveLearningRecord(saved.record.id, dbName);
    expect(fetched?.title).toBe('Binary Search Explained');

    const updated = await updateLearningRecord({ ...saved.record, subcategory: 'Searching' }, dbName);
    expect(updated.subcategory).toBe('Searching');

    const exported = await markRecordPdfExported(
      saved.record.id,
      'LearnMate-Library/DSA/Searching/Binary Search Explained - DSA.pdf',
      dbName
    );
    expect(exported?.pdfExportStatus).toBe('exported');
    expect(exported?.lastExportPath).toContain('LearnMate-Library/DSA/');

    await removeLearningRecord(saved.record.id, dbName);
    const afterDelete = await retrieveLearningRecord(saved.record.id, dbName);
    expect(afterDelete).toBeNull();
  });

  it('prevents duplicate records by updating existing record for same videoId and category', async () => {
    const dbName = makeDbName('dedupe');
    const first = await saveAnalysisToLibrary(
      {
        video: null,
        analysis: makeSampleAnalysis({
          videoId: 'dupVid999',
          title: 'Spring Boot Security',
          category: 'Spring Boot',
          subcategory: 'JWT',
          analyzedAt: '2026-12-15T09:00:00Z',
        }),
      },
      dbName
    );

    const second = await saveAnalysisToLibrary(
      {
        video: null,
        analysis: makeSampleAnalysis({
          videoId: 'dupVid999',
          title: 'Spring Boot Security (Updated)',
          category: 'Spring Boot',
          subcategory: 'OAuth2',
          analyzedAt: '2026-12-15T11:00:00Z',
        }),
      },
      dbName
    );

    expect(second.wasUpdated).toBe(true);
    expect(second.record.id).toBe(first.record.id);

    const all = await queryLearningLibrary({}, dbName);
    expect(all).toHaveLength(1);
    expect(all[0].subcategory).toBe('OAuth2');
  });

  it('supports title search, category/subcategory filtering, and recent/oldest sorting', async () => {
    const dbName = makeDbName('query');
    await saveAnalysisToLibrary(
      {
        video: null,
        analysis: makeSampleAnalysis({
          videoId: 'vidOld001',
          title: 'B+ Trees in DBMS',
          category: 'DBMS',
          subcategory: 'Indexing',
          analyzedAt: '2026-12-10T08:00:00Z',
        }),
      },
      dbName
    );
    await saveAnalysisToLibrary(
      {
        video: null,
        analysis: makeSampleAnalysis({
          videoId: 'vidNew002',
          title: 'Dynamic Programming Patterns',
          category: 'DSA',
          subcategory: 'DP',
          analyzedAt: '2026-12-15T08:00:00Z',
        }),
      },
      dbName
    );

    const recent = await queryLearningLibrary({ sortOrder: 'recent' }, dbName);
    expect(recent.map((r) => r.videoId)).toEqual(['vidNew002', 'vidOld001']);

    const oldest = await queryLearningLibrary({ sortOrder: 'oldest' }, dbName);
    expect(oldest.map((r) => r.videoId)).toEqual(['vidOld001', 'vidNew002']);

    const dsaOnly = await queryLearningLibrary({ category: 'DSA' }, dbName);
    expect(dsaOnly).toHaveLength(1);
    expect(dsaOnly[0].videoId).toBe('vidNew002');

    const bySearch = await queryLearningLibrary({ searchQuery: 'b+ trees' }, dbName);
    expect(bySearch).toHaveLength(1);
    expect(bySearch[0].category).toBe('DBMS');

    const bySub = await queryLearningLibrary({ subcategory: 'Indexing' }, dbName);
    expect(bySub).toHaveLength(1);
  });

  it('preserves existing v1 records when upgrading schema from v1 to v2', async () => {
    const dbName = makeDbName('upgrade_v1_v2');

    // Simulate a Phase 1 v1 database with an existing record
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open(dbName, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        const store = db.createObjectStore(LEARNING_RECORDS_STORE, { keyPath: 'id' });
        store.createIndex('category', 'category', { unique: false });
        store.createIndex('videoId', 'videoId', { unique: false });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      };
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction(LEARNING_RECORDS_STORE, 'readwrite');
        tx.objectStore(LEARNING_RECORDS_STORE).put({
          id: 'legacy-v1-rec',
          videoId: 'legVid001',
          title: 'Legacy Phase 1 Saved Video',
          url: 'https://www.youtube.com/watch?v=legVid001',
          category: 'Spring Boot',
          summary: 'Saved in Phase 1',
          createdAt: '2026-12-01T10:00:00Z',
          updatedAt: '2026-12-01T10:00:00Z',
        });
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
      req.onerror = () => reject(req.error);
    });

    // Upgrade to v2 via openLearnMateDatabase and verify data + new indexes
    const upgradedDb = await openLearnMateDatabase(dbName);
    expect(upgradedDb.version).toBe(2);
    const tx = upgradedDb.transaction(LEARNING_RECORDS_STORE, 'readonly');
    const store = tx.objectStore(LEARNING_RECORDS_STORE);
    expect(store.indexNames.contains('subcategory')).toBe(true);
    expect(store.indexNames.contains('analyzedAt')).toBe(true);
    upgradedDb.close();

    const preserved = await retrieveLearningRecord('legacy-v1-rec', dbName);
    expect(preserved?.title).toBe('Legacy Phase 1 Saved Video');
    expect(preserved?.category).toBe('Spring Boot');
  });
});
