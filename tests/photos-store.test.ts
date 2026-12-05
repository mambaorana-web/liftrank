import test from 'node:test';
import assert from 'node:assert/strict';

// ---------------------------------------------------------------- Minimales IndexedDB im Speicher (nur was src/db/idb.ts braucht)
function installFakeIndexedDb() {
  const dbs = new Map<string, Map<string, Map<string, unknown>>>();
  const later = (fn: () => void) => setTimeout(fn, 0);
  const makeDb = (stores: Map<string, Map<string, unknown>>) => ({
    objectStoreNames: { contains: (n: string) => stores.has(n) },
    createObjectStore: (n: string) => {
      stores.set(n, new Map());
      return {};
    },
    onversionchange: null as unknown,
    close() {},
    transaction(names: string | string[]) {
      const t: Record<string, unknown> & { oncomplete?: () => void; onerror?: () => void; onabort?: () => void; error: unknown } = { error: null };
      let pending = 0;
      const done = () => later(() => pending === 0 && t.oncomplete?.());
      const req = <T,>(fn: () => T) => {
        const r: { result?: T; onsuccess?: () => void } = {};
        pending++;
        later(() => {
          r.result = structuredClone(fn());
          r.onsuccess?.();
          pending--;
          done();
        });
        return r;
      };
      t.objectStore = (n: string) => {
        if (!([] as string[]).concat(names).includes(n)) throw new Error('Store nicht in Transaktion: ' + n);
        const m = stores.get(n)!;
        return {
          getAll: () => req(() => [...m.values()]),
          get: (id: string) => req(() => m.get(id)),
          put: (v: { id: string }) => req(() => (m.set(v.id, structuredClone(v)), v.id)),
          delete: (id: string) => req(() => (m.delete(id), undefined)),
          clear: () => req(() => (m.clear(), undefined)),
        };
      };
      done();
      return t;
    },
  });
  (globalThis as unknown as { indexedDB: unknown }).indexedDB = {
    open(name: string) {
      const r: { result?: unknown; onupgradeneeded?: (e: { oldVersion: number }) => void; onsuccess?: () => void } = {};
      later(() => {
        const isNew = !dbs.has(name);
        if (isNew) dbs.set(name, new Map());
        const db = makeDb(dbs.get(name)!);
        r.result = db;
        if (isNew) r.onupgradeneeded?.({ oldVersion: 0 });
        r.onsuccess?.();
      });
      return r;
    },
  };
}
installFakeIndexedDb();

const store = await import('../src/app/store.ts');
const { addPhoto, deletePhoto, restorePhoto, purgePhoto, updatePhoto, getPhotoBlob, exportPhotosZip, importPhotosZip, hasPhotoToday, getState, initStore, updatePhotoSettings, buildBackup, buildBackupWithPhotos, restoreBackup, parseBackup, resetAll } = store;
const { localDate } = await import('../src/photos/logic.ts');
const { readZip } = await import('../src/ui/zip.ts');

const jpg = (n: number) => new Blob([new Uint8Array([0xff, 0xd8, n, n, n, 0xff, 0xd9])], { type: 'image/jpeg' });
const today = localDate(new Date());
const input = (o: Partial<Parameters<typeof addPhoto>[0]> = {}) => ({ date: today, takenAt: Date.now(), pose: 'vorne', full: jpg(1), thumb: jpg(2), width: 1080, height: 1440, ...o });

await initStore();

test('Foto speichern: +5 Coins beim ersten des Tages, danach 0', async () => {
  const c0 = getState().wallet.coins;
  assert.equal(hasPhotoToday(getState()), false);
  const a = await addPhoto(input());
  assert.equal(a.coins, 5);
  assert.equal(getState().wallet.coins, c0 + 5);
  assert.equal(getState().wallet.history[0].reason, 'Fortschrittsfoto');
  assert.ok(hasPhotoToday(getState()));
  const b = await addPhoto(input({ pose: 'seite' }));
  assert.equal(b.coins, 0);
  assert.equal(getState().wallet.coins, c0 + 5);
  assert.equal(getState().photoSettings.lastPose, 'seite');
  // Löschen und neu aufnehmen: keine zweiten Coins
  deletePhoto(a.photo.id);
  deletePhoto(b.photo.id);
  assert.equal(hasPhotoToday(getState()), false);
  const c = await addPhoto(input());
  assert.equal(c.coins, 0);
  assert.equal(getState().wallet.coins, c0 + 5);
});

test('Mediathek-Foto mit altem Datum: keine Coins', async () => {
  const c0 = getState().wallet.coins;
  const r = await addPhoto(input({ date: '2026-01-02', fromLibrary: true, takenAt: new Date(2026, 0, 2, 12).getTime() }));
  assert.equal(r.coins, 0);
  assert.equal(r.milestone, null);
  assert.equal(r.photo.fromLibrary, true);
  assert.equal(getState().wallet.coins, c0);
});

test('Bilder getrennt gespeichert, Notiz gekürzt, Papierkorb', async () => {
  const p = getState().photos.find((x) => !x.deletedAt)!;
  const full = await getPhotoBlob(p.id, 'full');
  const thumb = await getPhotoBlob(p.id, 'thumb');
  assert.ok(full && thumb);
  assert.equal(full!.size, 7);
  updatePhoto(p.id, { note: 'x'.repeat(200), favorite: true });
  const u = getState().photos.find((x) => x.id === p.id)!;
  assert.equal(u.note!.length, 140);
  assert.equal(u.favorite, true);
  updatePhoto(p.id, { note: '   ' });
  assert.equal(getState().photos.find((x) => x.id === p.id)!.note, undefined);
  deletePhoto(p.id);
  assert.ok(getState().photos.find((x) => x.id === p.id)!.deletedAt);
  restorePhoto(p.id);
  assert.equal(getState().photos.find((x) => x.id === p.id)!.deletedAt, null);
  const gone = getState().photos.find((x) => x.deletedAt)!;
  await purgePhoto(gone.id);
  assert.equal(getState().photos.some((x) => x.id === gone.id), false);
  assert.equal(await getPhotoBlob(gone.id, 'full'), null);
});

test('Meilenstein 7 Foto-Tage: +15 einmalig (nur mit Foto von heute)', async () => {
  // 6 frühere Foto-Tage per Mediathek nachtragen (bringen selbst nichts)
  await resetAll();
  for (let d = 1; d <= 6; d++) await addPhoto(input({ date: `2026-01-0${d}`, fromLibrary: true }));
  const c0 = getState().wallet.coins;
  const r = await addPhoto(input());
  assert.equal(r.coins, 5);
  assert.deepEqual(r.milestone, { days: 7, coins: 15 });
  assert.equal(getState().wallet.coins, c0 + 20);
  assert.deepEqual(getState().wallet.photoMilestones, [7]);
  assert.equal(getState().wallet.history[0].reason, 'Foto-Meilenstein 7 Tage');
});

test('Foto-Sicherung (ZIP): Export und Import, Duplikate übersprungen, keine Coins', async () => {
  const before = getState().photos.filter((p) => !p.deletedAt);
  const zip = await exportPhotosZip();
  assert.equal(zip.type, 'application/zip');
  assert.ok(getState().photoSettings.lastPhotoBackupAt);
  const entries = readZip(new Uint8Array(await zip.arrayBuffer()));
  assert.equal(entries[0].name, 'photos.json');
  assert.equal(entries.length, before.length + 1);
  assert.ok(entries.slice(1).every((e) => /^\d{4}-\d{2}-\d{2}_vorne_[a-zA-Z0-9]+\.jpg$/.test(e.name)));
  // gleiche Fotos nochmal → alles übersprungen
  assert.deepEqual(await importPhotosZip(zip), { added: 0, skipped: before.length });
  // frisches Profil → alles wieder da, Coins unverändert
  await resetAll();
  assert.equal(getState().photos.length, 0);
  const coins = getState().wallet.coins;
  assert.deepEqual(await importPhotosZip(zip), { added: before.length, skipped: 0 });
  assert.equal(getState().photos.length, before.length);
  assert.equal(getState().wallet.coins, coins);
  const p = getState().photos[0];
  assert.equal((await getPhotoBlob(p.id, 'full'))!.size, 7);
  assert.ok(await getPhotoBlob(p.id, 'thumb')); // ohne Browser: Vollbild als Vorschau
  await assert.rejects(importPhotosZip(new Blob([new Uint8Array(40)])), /keine gültige ZIP/);
});

test('JSON-Backup: Metadaten immer, Bilder nur mit Schalter; Einspielen löscht keine Fotos', async () => {
  const n = getState().photos.length;
  assert.ok(n > 0);
  const small = buildBackup();
  assert.equal(small.schema, 2);
  assert.equal(small.data.photos!.length, n);
  assert.equal(small.data.photoBlobs, undefined);
  assert.equal((await buildBackupWithPhotos()).data.photoBlobs, undefined);
  // Backup ohne Bilder einspielen: Fotos auf dem Gerät bleiben
  await restoreBackup(parseBackup(JSON.stringify(small)));
  assert.equal(getState().photos.length, n);
  assert.ok(await getPhotoBlob(getState().photos[0].id, 'full'));
  // mit Bildern
  updatePhotoSettings({ includeInBackup: true });
  const big = await buildBackupWithPhotos();
  assert.equal(big.data.photoBlobs!.length, n);
  assert.equal(big.data.photoSettings!.includeInBackup, true);
  await resetAll();
  assert.equal(getState().photos.length, 0);
  await restoreBackup(parseBackup(JSON.stringify(big)));
  assert.equal(getState().photos.length, n);
  assert.equal(getState().photoSettings.includeInBackup, true);
  assert.equal((await getPhotoBlob(getState().photos[0].id, 'full'))!.size, 7);
});

test('Altes Backup (Schema 1) bleibt importierbar', () => {
  const b = buildBackup();
  const old = { ...b, schema: 1, data: { ...b.data, photos: undefined, photoSettings: undefined } };
  assert.doesNotThrow(() => parseBackup(JSON.stringify(old)));
});

test('Gelöschte Fotos nach 30 Tagen beim Start endgültig weg', async () => {
  const p = getState().photos[0];
  deletePhoto(p.id);
  // Löschzeitpunkt 31 Tage zurückdatieren (direkt in der Datenbank)
  const db = await import('../src/db/idb.ts');
  await db.put('photos', { ...getState().photos.find((x) => x.id === p.id)!, deletedAt: Date.now() - 31 * 86_400_000 });
  await initStore();
  assert.equal(getState().photos.some((x) => x.id === p.id), false);
  assert.equal(await getPhotoBlob(p.id, 'full'), null);
});

test('Einmal-Geschenk: 1000 Coins genau einmal', () => {
  const c0 = getState().wallet.coins;
  assert.equal(store.claimGift('test-geschenk', 1000, 'Geschenk'), 1000);
  assert.equal(getState().wallet.coins, c0 + 1000);
  assert.equal(getState().wallet.history[0].reason, 'Geschenk');
  assert.equal(store.claimGift('test-geschenk', 1000, 'Geschenk'), 0);
  assert.equal(getState().wallet.coins, c0 + 1000);
});
