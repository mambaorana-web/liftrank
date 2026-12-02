/**
 * Kleiner Promise-Wrapper um IndexedDB (ersetzt Dexie, siehe docs/DECISIONS.md).
 * Schema-Versionierung über DB_VERSION + upgrade-Funktion.
 */
export const DB_NAME = 'liftrank';
export const DB_VERSION = 1;
export const STORES = ['profile', 'equipment', 'exercises', 'templates', 'workouts', 'bodyweights', 'meta'] as const;
export type StoreName = (typeof STORES)[number];

let dbPromise: Promise<IDBDatabase> | null = null;

function upgrade(db: IDBDatabase, oldVersion: number) {
  // v0 → v1: alle Stores anlegen
  if (oldVersion < 1) {
    for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
  }
  // Künftige Migrationen hier: if (oldVersion < 2) { … }
}

export function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (ev) => upgrade(req.result, ev.oldVersion);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Datenbank ist blockiert – bitte andere Tabs schließen.'));
  });
  return dbPromise;
}

function tx<T>(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return openDb().then(
    (db) =>
      new Promise<T | undefined>((resolve, reject) => {
        const t = db.transaction(store, mode);
        const s = t.objectStore(store);
        const req = fn(s);
        let result: T | undefined;
        if (req) req.onsuccess = () => (result = req.result);
        t.oncomplete = () => resolve(result);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error);
      }),
  );
}

export function getAll<T>(store: StoreName): Promise<T[]> {
  return tx<T[]>(store, 'readonly', (s) => s.getAll() as IDBRequest<T[]>).then((r) => r ?? []);
}

export function put<T extends { id: string }>(store: StoreName, value: T): Promise<void> {
  return tx(store, 'readwrite', (s) => s.put(value)).then(() => undefined);
}

export function putMany<T extends { id: string }>(store: StoreName, values: T[]): Promise<void> {
  if (!values.length) return Promise.resolve();
  return tx(store, 'readwrite', (s) => {
    for (const v of values) s.put(v);
  }).then(() => undefined);
}

export function remove(store: StoreName, id: string): Promise<void> {
  return tx(store, 'readwrite', (s) => s.delete(id)).then(() => undefined);
}

export function clearAll(): Promise<void> {
  return openDb().then(
    (db) =>
      new Promise<void>((resolve, reject) => {
        const t = db.transaction([...STORES], 'readwrite');
        for (const s of STORES) t.objectStore(s).clear();
        t.oncomplete = () => resolve();
        t.onerror = () => reject(t.error);
      }),
  );
}
