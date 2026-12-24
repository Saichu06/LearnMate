import type { LearningCategory, LearningRecord } from '../types/learning';
import {
  DB_NAME,
  LEARNING_RECORDS_STORE,
  openLearnMateDatabase,
} from './indexedDb';

/**
 * Low-level IndexedDB repository for {@link LearningRecord} persistence.
 * Keeps database transaction mechanics isolated from higher-level library business rules.
 */

export async function getRecordById(
  id: string,
  dbName: string = DB_NAME
): Promise<LearningRecord | null> {
  const db = await openLearnMateDatabase(dbName);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LEARNING_RECORDS_STORE, 'readonly');
    const store = tx.objectStore(LEARNING_RECORDS_STORE);
    const req = store.get(id);

    req.onsuccess = () => resolve((req.result as LearningRecord | undefined) ?? null);
    req.onerror = () => reject(req.error ?? new Error('Failed to retrieve learning record.'));
    tx.oncomplete = () => db.close();
  });
}

export async function getAllRecords(dbName: string = DB_NAME): Promise<LearningRecord[]> {
  const db = await openLearnMateDatabase(dbName);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LEARNING_RECORDS_STORE, 'readonly');
    const store = tx.objectStore(LEARNING_RECORDS_STORE);
    const req = store.getAll();

    req.onsuccess = () => resolve((req.result as LearningRecord[]) ?? []);
    req.onerror = () => reject(req.error ?? new Error('Failed to read learning records.'));
    tx.oncomplete = () => db.close();
  });
}

export async function getRecordsByCategory(
  category: LearningCategory,
  dbName: string = DB_NAME
): Promise<LearningRecord[]> {
  const db = await openLearnMateDatabase(dbName);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LEARNING_RECORDS_STORE, 'readonly');
    const store = tx.objectStore(LEARNING_RECORDS_STORE);
    const index = store.index('category');
    const req = index.getAll(category);

    req.onsuccess = () => resolve((req.result as LearningRecord[]) ?? []);
    req.onerror = () => reject(req.error ?? new Error('Failed to filter records by category.'));
    tx.oncomplete = () => db.close();
  });
}

export async function findRecordsByVideoId(
  videoId: string,
  dbName: string = DB_NAME
): Promise<LearningRecord[]> {
  const db = await openLearnMateDatabase(dbName);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LEARNING_RECORDS_STORE, 'readonly');
    const store = tx.objectStore(LEARNING_RECORDS_STORE);
    const index = store.index('videoId');
    const req = index.getAll(videoId);

    req.onsuccess = () => resolve((req.result as LearningRecord[]) ?? []);
    req.onerror = () => reject(req.error ?? new Error('Failed to query records by videoId.'));
    tx.oncomplete = () => db.close();
  });
}

export async function findRecordByVideoIdAndCategory(
  videoId: string,
  category: LearningCategory,
  dbName: string = DB_NAME
): Promise<LearningRecord | null> {
  const matches = await findRecordsByVideoId(videoId, dbName);
  return matches.find((record) => record.category === category) ?? null;
}

export async function putRecord(
  record: LearningRecord,
  dbName: string = DB_NAME
): Promise<LearningRecord> {
  const db = await openLearnMateDatabase(dbName);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LEARNING_RECORDS_STORE, 'readwrite');
    const store = tx.objectStore(LEARNING_RECORDS_STORE);
    const req = store.put(record);

    req.onsuccess = () => resolve(record);
    req.onerror = () => reject(req.error ?? new Error('Failed to save learning record.'));
    tx.oncomplete = () => db.close();
  });
}

export async function deleteRecordById(
  id: string,
  dbName: string = DB_NAME
): Promise<void> {
  const db = await openLearnMateDatabase(dbName);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LEARNING_RECORDS_STORE, 'readwrite');
    const store = tx.objectStore(LEARNING_RECORDS_STORE);
    const req = store.delete(id);

    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error('Failed to delete learning record.'));
    tx.oncomplete = () => db.close();
  });
}
