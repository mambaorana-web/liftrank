/**
 * „Mein Weg“ – Fortschrittsfotos (Auftrag: docs/prompts/2026-12-05-fortschrittsfotos.md).
 * PhotosHost wird einmal in App.tsx eingebunden und zeigt Aufnahme, Galerie, Betrachter, Vergleich und Zeitraffer.
 * Dazu Karten für Startseite und Trainings-Zusammenfassung und die Einstellungen fürs Profil.
 */
import { useEffect, useRef, useState } from 'react';
import { exportPhotosZip, getPhotoBlob, hasPhotoToday, importPhotosZip, updatePhotoSettings, useAppState } from '../../app/store';
import { isNative, schedulePhotoReminders } from '../../native/bridge';
import { dayNumber, findLookback, localDate, photoWeekStreak } from '../../photos/logic';
import type { PhotoReminder } from '../../photos/types';
import { Segmented, Switch, toast } from '../components/kit';
import { Icon } from '../icons';
import { saveFile } from '../share';
import { openCapture, openGallery } from '../photos/bus';
import { CaptureSheet, LookbackCard } from '../photos/Capture';
import { GallerySheet } from '../photos/Gallery';
import { PhotoViewer } from '../photos/Viewer';
import { PhotoCompare } from '../photos/Compare';
import { PhotoTimelapse } from '../photos/Timelapse';
import { fmtPhotoDate, usePhotoUrl } from '../photos/media';
import '../photos.css';

export { openCapture, openGallery, openViewer } from '../photos/bus';

export function PhotosHost() {
  const s = useAppState();
  // Erinnerungen neu planen, wenn sich Einstellungen oder „heute schon Foto“ ändern (ohne Rückfrage)
  const today = hasPhotoToday(s);
  const st = s.photoSettings;
  useEffect(() => {
    if (!s.ready || !isNative()) return;
    schedulePhotoReminders(st, { hasPhotoToday: today }).catch(() => undefined);
  }, [s.ready, today, st.reminder, st.time, st.weekday]);
  return (
    <>
      <GallerySheet />
      <CaptureSheet />
      <PhotoViewer />
      <PhotoCompare />
      <PhotoTimelapse />
    </>
  );
}

/** Startseite: „Mein Weg“ mit letztem Foto (unscharf) und „Heutiges Foto“ */
export function PhotoHomeCard() {
  const s = useAppState();
  const alive = s.photos.filter((p) => !p.deletedAt);
  if (!alive.length && s.photoSettings.reminder === 'aus') return null;
  const done = hasPhotoToday(s);
  const last = alive.length ? alive.reduce((a, b) => (b.date > a.date || (b.date === a.date && b.takenAt > a.takenAt) ? b : a)) : null;
  const streak = photoWeekStreak(s.photos);
  const today = localDate(new Date());
  return (
    <div className="card mt ph-home" data-testid="photo-home">
      <button className="ph-home-main" onClick={openGallery} aria-label="Mein Weg öffnen">
        <LastThumb id={last?.id ?? null} />
        <div className="grow" style={{ textAlign: 'left' }}>
          <div style={{ fontWeight: 700 }}>Mein Weg</div>
          <div className="small muted">
            {done ? `Heute erledigt ✓ – Tag ${dayNumber(s.photos, today)}` : last ? `Letztes Foto: ${fmtPhotoDate(last.date)}${streak ? ` · ${streak} ${streak === 1 ? 'Woche' : 'Wochen'} Serie` : ''}` : 'Fortschrittsfotos – nur auf deinem iPhone'}
          </div>
        </div>
        <Icon name="chevron" className="chev" />
      </button>
      {!done && (
        <button className="btn sm primary block mt" onClick={() => openCapture()} data-testid="photo-today">
          <Icon name="plus" /> Heutiges Foto{s.wallet.photoCoinDates?.includes(today) ? '' : ' · +5 Coins'}
        </button>
      )}
    </div>
  );
}

function LastThumb({ id }: { id: string | null }) {
  const url = usePhotoUrl(id, 'thumb');
  return <span className="ph-home-thumb">{url ? <img src={url} alt="" className="blurred" /> : <Icon name="user" />}</span>;
}

/** Trainings-Zusammenfassung: „Fortschrittsfoto machen?“ – nur wenn heute noch keins und Erinnerung nicht aus */
export function SummaryPhotoCard({ workoutId, onOpen }: { workoutId: string; onOpen: () => void }) {
  const s = useAppState();
  const [hidden, setHidden] = useState(false);
  if (hidden || hasPhotoToday(s) || s.photoSettings.reminder === 'aus') return null;
  const today = localDate(new Date());
  const coins = !s.wallet.photoCoinDates?.includes(today);
  return (
    <div className="card mt ph-summary" data-testid="summary-photo">
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <span className="ph-home-thumb"><Icon name="user" /></span>
        <div className="grow">
          <div style={{ fontWeight: 700 }}>Fortschrittsfoto machen?</div>
          <div className="small muted">Direkt nach dem Training ist das Licht gleich und du bist gepumpt – ideal zum Vergleichen.{coins ? ' +5 Coins.' : ''}</div>
        </div>
      </div>
      <div className="grid2 mt">
        <button className="btn sm ghost" onClick={() => setHidden(true)}>Heute nicht</button>
        <button className="btn sm primary" onClick={() => { onOpen(); openCapture({ workoutId }); }} data-testid="summary-photo-go">Foto machen</button>
      </div>
    </div>
  );
}

/** Rückblick-Karte (Vor 30/90/365 Tagen) zum heutigen Foto – für die Startseite */
export function PhotoLookback() {
  const s = useAppState();
  const today = localDate(new Date());
  const todays = s.photos.filter((p) => !p.deletedAt && p.date === today);
  for (const p of todays) {
    for (const d of [365, 90, 30]) {
      const then = findLookback(s.photos, p.pose, today, d);
      if (then && then.id !== p.id) return <div className="mt"><LookbackCard days={d} then={then} now={p} blur /></div>;
    }
  }
  return null;
}

/** Kalender-Hilfe für den Verlauf: lokales Datum → Foto-IDs */
export function photosByDate(photos: { id: string; date: string; deletedAt?: number | null }[]): Map<string, string[]> {
  const m = new Map<string, string[]>();
  for (const p of photos) if (!p.deletedAt) m.set(p.date, [...(m.get(p.date) ?? []), p.id]);
  return m;
}

const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

/** Profil → „Mein Weg“: Einstellungen, Sichern, Importieren, Speicherbedarf */
export function PhotoSettingsCard() {
  const s = useAppState();
  const st = s.photoSettings;
  const alive = s.photos.filter((p) => !p.deletedAt);
  const [bytes, setBytes] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const ids = s.photos.map((p) => p.id).join(',');

  useEffect(() => {
    let alive2 = true;
    (async () => {
      let sum = 0;
      for (const p of s.photos) {
        const [f, t] = await Promise.all([getPhotoBlob(p.id, 'full'), getPhotoBlob(p.id, 'thumb')]);
        sum += (f?.size ?? 0) + (t?.size ?? 0);
      }
      if (alive2) setBytes(sum);
    })().catch(() => undefined);
    return () => {
      alive2 = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);

  const setReminder = async (r: PhotoReminder) => {
    updatePhotoSettings({ reminder: r });
    if ((r === 'taeglich' || r === 'woechentlich') && isNative()) {
      const res = await schedulePhotoReminders({ ...st, reminder: r }, { hasPhotoToday: hasPhotoToday(s), ask: true });
      if (res === 'denied') toast('Mitteilungen sind aus – in den iPhone-Einstellungen → LiftRank erlauben');
    }
  };

  const doExport = async () => {
    if (busy) return;
    if (!alive.length) return toast('Noch keine Fotos zum Sichern.');
    setBusy(true);
    try {
      const zip = await exportPhotosZip();
      const d = localDate(new Date());
      await saveFile(`liftrank-fotos-${d}.zip`, zip, 'application/zip');
    } catch {
      toast('Sichern hat nicht geklappt.');
    } finally {
      setBusy(false);
    }
  };

  const doImport = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    try {
      const r = await importPhotosZip(f);
      toast(r.added ? `${r.added} ${r.added === 1 ? 'Foto' : 'Fotos'} importiert${r.skipped ? `, ${r.skipped} schon vorhanden` : ''}` : 'Alle Fotos waren schon vorhanden.');
    } catch (e) {
      toast((e as Error).message || 'Das ist keine LiftRank-Fotodatei.');
    } finally {
      setBusy(false);
    }
  };

  const mb = bytes == null ? '…' : bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} KB` : `${(bytes / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 1 })} MB`;
  const lastBackup = st.lastPhotoBackupAt ? new Date(st.lastPhotoBackupAt).toLocaleDateString('de-DE') : 'noch nie';

  return (
    <div className="card stack" data-testid="photo-settings">
      <button className="ph-home-main" onClick={openGallery} data-testid="profile-open-gallery">
        <span className="ph-home-thumb"><Icon name="user" /></span>
        <div className="grow" style={{ textAlign: 'left' }}>
          <div style={{ fontWeight: 700 }}>Mein Weg öffnen</div>
          <div className="small muted">{alive.length} {alive.length === 1 ? 'Foto' : 'Fotos'} · {mb}</div>
        </div>
        <Icon name="chevron" className="chev" />
      </button>
      <div>
        <div className="small muted" style={{ marginBottom: 6 }}>Erinnerung ans Foto</div>
        <Segmented value={st.reminder} onChange={setReminder} label="Erinnerung" options={[{ value: 'aus', label: 'Aus' }, { value: 'training', label: 'Training' }, { value: 'taeglich', label: 'Täglich' }, { value: 'woechentlich', label: 'Wöchentl.' }]} />
        <div className="tiny faint mt">{st.reminder === 'aus' ? 'Keine Erinnerung.' : st.reminder === 'training' ? 'Nach jedem Training fragt die Zusammenfassung nach einem Foto – keine Mitteilung.' : 'Mitteilung zur gewählten Zeit – nicht, wenn du heute schon ein Foto hast.'}</div>
      </div>
      {(st.reminder === 'taeglich' || st.reminder === 'woechentlich') && (
        <div className="grid2">
          <label className="field"><span>Uhrzeit</span><input className="input" type="time" value={st.time} onChange={(e) => e.target.value && updatePhotoSettings({ time: e.target.value })} /></label>
          {st.reminder === 'woechentlich' && (
            <label className="field"><span>Wochentag</span>
              <select className="input" value={st.weekday} onChange={(e) => updatePhotoSettings({ weekday: Number(e.target.value) })}>
                {[1, 2, 3, 4, 5, 6, 0].map((d) => <option key={d} value={d}>{WEEKDAYS[d]}</option>)}
              </select>
            </label>
          )}
        </div>
      )}
      <Switch on={st.lock} onChange={(v) => updatePhotoSettings({ lock: v })} label="Galerie sperren" desc={isNative() ? 'Öffnen nur mit Face ID oder Code' : 'Vorschau unscharf, bis du tippst'} />
      <Switch on={st.includeInBackup} onChange={(v) => updatePhotoSettings({ includeInBackup: v })} label="Fotos ins normale Backup" desc="Macht das Backup deutlich größer. Besser: „Fotos sichern“." />
      <div className="grid2">
        <button className="btn" onClick={doExport} disabled={busy} data-testid="photos-export">Fotos sichern</button>
        <button className="btn" onClick={() => fileRef.current?.click()} disabled={busy} data-testid="photos-import-btn">Importieren</button>
      </div>
      <input ref={fileRef} type="file" accept=".zip,application/zip" hidden data-testid="photos-import" onChange={(e) => { doImport(e.target.files?.[0]); e.target.value = ''; }} />
      <div className="tiny faint">Letztes Foto-Backup: {lastBackup}. Die Datei enthält alle Fotos als JPEG – bewahre sie sicher auf.</div>
    </div>
  );
}

