/**
 * IndexedDB database initialization and schema versioning for LearnMate.
 *
 * Schema history:
 * - v1: Created `learning_records` store with `category`, `videoId`, `createdAt` indexes.
 * - v2 (Phase 2C): Added `subcategory` and `analyzedAt` indexes to support structured
 *   analysis organization and chronological sorting.
 */

export const DB_NAME = 'learnmate_db';
export const DB_VERSION = 2;
export const LEARNING_RECORDS_STORE = 'learning_records';

/**
 * Opens (and initializes or upgrades if needed) the LearnMate IndexedDB database.
 * Accepts an optional database name override to isolate automated tests.
 */
export function openLearnMateDatabase(dbName: string = DB_NAME): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this browser environment.'));
      return;
    }

    const request = indexedDB.open(dbName, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      const transaction = request.transaction;

      let store: IDBObjectStore;
      if (!db.objectStoreNames.contains(LEARNING_RECORDS_STORE)) {
        store = db.createObjectStore(LEARNING_RECORDS_STORE, { keyPath: 'id' });
      } else if (transaction) {
        store = transaction.objectStore(LEARNING_RECORDS_STORE);
      } else {
        return;
      }

      if (!store.indexNames.contains('category')) {
        store.createIndex('category', 'category', { unique: false });
      }
      if (!store.indexNames.contains('subcategory')) {
        store.createIndex('subcategory', 'subcategory', { unique: false });
      }
      if (!store.indexNames.contains('videoId')) {
        store.createIndex('videoId', 'videoId', { unique: false });
      }
      if (!store.indexNames.contains('analyzedAt')) {
        store.createIndex('analyzedAt', 'analyzedAt', { unique: false });
      }
      if (!store.indexNames.contains('createdAt')) {
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Failed to open LearnMate IndexedDB database.'));
  });
}
