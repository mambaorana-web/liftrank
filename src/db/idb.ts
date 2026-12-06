/**
 * Kleiner Promise-Wrapper um IndexedDB (ersetzt Dexie, siehe docs/DECISIONS.md).
 * Schema-Versionierung über DB_VERSION + upgrade-Funktion.
 */
export const DB_NAME = 'liftrank';
export const DB_VERSION = 4;
export const STORES = ['profile', 'equipment', 'exercises', 'templates', 'workouts', 'bodyweights', 'meta', 'foodlog', 'foods', 'measurements', 'photos', 'photoblobs', 'friends'] as const;
export type StoreName = (typeof STORES)[number];

let dbPromise: Promise<IDBDatabase> | null = null;

function upgrade(db: IDBDatabase, oldVersion: number) {
  // v0 → v1: alle Stores anlegen
  if (oldVersion < 1) {
    for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
  }
  // v1 → v2: Ernährung (Tagebuch, eigene/Online-Lebensmittel) und Körpermaße
  if (oldVersion < 2) {
    for (const s of ['foodlog', 'foods', 'measurements']) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
  }
  // v2 → v3: Fortschrittsfotos (Metadaten getrennt von den Bilddaten, damit die Galerie schnell lädt)
  if (oldVersion < 3) {
    for (const s of ['photos', 'photoblobs']) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
  }
  // v3 → v4: Freunde (ausgetauschte Profilkarten, siehe src/social)
  if (oldVersion < 4) {
    if (!db.objectStoreNames.contains('friends')) db.createObjectStore('friends', { keyPath: 'id' });
  }
}

export function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (ev) => upgrade(req.result, ev.oldVersion);
    req.onsuccess = () => {
      const db = req.result;
      // Neue App-Version in einem anderen Tab will upgraden: Verbindung freigeben und neu laden
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
        if (typeof location !== 'undefined') location.reload();
      };
      resolve(db);
    };
    req.onerror = () => reject(req.error);
    // Blockiert heißt nur „warten“: sobald andere Tabs schließen, kommt onsuccess doch noch
    req.onblocked = () => console.warn('LiftRank: Datenbank-Upgrade wartet auf andere geöffnete Tabs.');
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

export function get<T>(store: StoreName, id: string): Promise<T | undefined> {
  return tx<T>(store, 'readonly', (s) => s.get(id) as IDBRequest<T>);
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

/** Alle Stores leeren – optional bis auf `except` (z. B. Fotos beim Einspielen eines Backups ohne Bilder). */
export function clearAll(except: readonly StoreName[] = []): Promise<void> {
  const list = STORES.filter((s) => !except.includes(s));
  return openDb().then(
    (db) =>
      new Promise<void>((resolve, reject) => {
        const t = db.transaction([...list], 'readwrite');
        for (const s of list) t.objectStore(s).clear();
        t.oncomplete = () => resolve();
        t.onerror = () => reject(t.error);
      }),
  );
}
