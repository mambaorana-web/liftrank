import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { deletePhoto, getPhotoBlob, restorePhoto, updatePhoto, useAppState } from '../../app/store';
import { saveToPhotos } from '../../native/bridge';
import { dayNumber } from '../../photos/logic';
import type { ProgressPhoto } from '../../photos/types';
import { fmtKg } from '../format';
import { haptic, toast } from '../components/kit';
import { Icon } from '../icons';
import { saveFile } from '../share';
import { closeViewer, openCompare, usePhotoUi, mayShow } from './bus';
import { poseLabel } from './Capture';
import { fmtPhotoDate, usePhotoUrl } from './media';
import '../photos.css';

/** Foto bewusst in die eigene Mediathek exportieren – mit Hinweis vorher */
export async function exportToLibrary(p: ProgressPhoto): Promise<void> {
  if (!window.confirm('Das Foto landet in deiner Mediathek. Von dort lässt es sich leichter versehentlich teilen. Trotzdem sichern?')) return;
  const blob = await getPhotoBlob(p.id, 'full');
  if (!blob) return void toast('Foto nicht gefunden');
  const name = `liftrank-${p.date}.jpg`;
  const r = await saveToPhotos(name, new Uint8Array(await blob.arrayBuffer()), 'image');
  if (r === true) toast('In Fotos gesichert');
  else if (r === 'unavailable') await saveFile(name, blob, 'image/jpeg');
  else toast('Speichern in Fotos hat nicht geklappt – erlaube LiftRank den Zugriff in den Einstellungen.');
}

/** Vollbild-Betrachter: wischen (Tag für Tag), Doppeltipp-Zoom, nach unten wischen schließt */
export function PhotoViewer() {
  const ui = usePhotoUi();
  const s = useAppState();
  const v = ui.viewer;
  const list = v ? v.ids.map((id) => s.photos.find((p) => p.id === id)).filter((p): p is ProgressPhoto => !!p && !p.deletedAt) : [];
  const [idx, setIdx] = useState(0);
  const [dx, setDx] = useState(0);
  const [dy, setDy] = useState(0);
  const [zoom, setZoom] = useState<{ on: boolean; x: number; y: number }>({ on: false, x: 50, y: 50 });
  const [editNote, setEditNote] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const start = useRef<{ x: number; y: number; t: number; axis: 'x' | 'y' | null } | null>(null);
  const lastTap = useRef(0);

  useEffect(() => {
    if (!v) return;
    setIdx(Math.max(0, v.ids.filter((id) => s.photos.some((p) => p.id === id && !p.deletedAt)).indexOf(v.id)));
    setZoom({ on: false, x: 50, y: 50 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v?.id]);
  useEffect(() => {
    if (!v) return;
    const onKey = (e: KeyboardEvent) => {
      // vor den Sheets abfangen, sonst schließt Escape auch die Galerie darunter
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        closeViewer();
      }
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });
  useEffect(() => {
    setConfirmDel(false);
    setEditNote(null);
  }, [idx]);

  const i = Math.max(0, Math.min(idx, list.length - 1));
  function go(d: number) {
    const n = i + d;
    if (n < 0 || n >= list.length) return;
    haptic('tap', null);
    setIdx(n);
    setZoom({ on: false, x: 50, y: 50 });
  }
  if (!v || !list.length) return null;
  if (!mayShow(ui, s.photoSettings.lock)) return null;
  const p = list[i];

  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return; // Pfeil-Knöpfe nicht abfangen
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    start.current = { x: e.clientX, y: e.clientY, t: Date.now(), axis: null };
  };
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const st = start.current;
    if (!st || zoom.on) return;
    const mx = e.clientX - st.x;
    const my = e.clientY - st.y;
    if (!st.axis && Math.hypot(mx, my) > 8) st.axis = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
    if (st.axis === 'x') setDx(mx);
    if (st.axis === 'y') setDy(Math.max(0, my));
  };
  const onUp = (e: RPointerEvent<HTMLDivElement>) => {
    const st = start.current;
    start.current = null;
    if (!st) return;
    const mx = e.clientX - st.x;
    const my = e.clientY - st.y;
    const w = (e.currentTarget as HTMLElement).clientWidth || 360;
    setDx(0);
    setDy(0);
    if (st.axis === 'x' && !zoom.on) {
      if (mx < -w * 0.18) go(1); // nach links wischen = neueres Foto (Liste ist neueste zuerst → weiter = älter)
      else if (mx > w * 0.18) go(-1);
      return;
    }
    if (st.axis === 'y' && my > 120 && !zoom.on) return closeViewer();
    if (!st.axis && Date.now() - st.t < 300) {
      // Doppeltipp: Zoom an der Tippstelle
      if (Date.now() - lastTap.current < 320) {
        const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
        setZoom((z) => (z.on ? { on: false, x: 50, y: 50 } : { on: true, x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 }));
        lastTap.current = 0;
      } else lastTap.current = Date.now();
    }
  };

  const wo = p.workoutId ? s.workouts.find((w) => w.id === p.workoutId) : undefined;
  const firstOfPose = s.photos.filter((x) => !x.deletedAt && x.pose === p.pose).sort((a, b) => (a.date === b.date ? a.takenAt - b.takenAt : a.date < b.date ? -1 : 1))[0];

  return createPortal(
    <div className="pv" role="dialog" aria-modal="true" aria-label="Foto ansehen" data-testid="photo-viewer" style={{ ['--pv-dim' as string]: String(Math.max(0.3, 1 - dy / 400)) }}>
      <div className="pv-top">
        <button className="icon-btn" onClick={closeViewer} aria-label="Schließen"><Icon name="x" /></button>
        <div className="pv-title">
          <div className="serif">Tag {dayNumber(s.photos, p.date)}</div>
          <div className="tiny muted">{i + 1} von {list.length}</div>
        </div>
        <div className="row" style={{ gap: 2 }}>
          <button className={'icon-btn' + (p.favorite ? ' fav-on' : '')} onClick={() => { updatePhoto(p.id, { favorite: !p.favorite }); haptic('tap'); }} aria-pressed={p.favorite} aria-label={p.favorite ? 'Favorit entfernen' : 'Als Favorit markieren'} data-testid="viewer-fav">
            <span style={{ fontSize: 22, lineHeight: 1 }}>{p.favorite ? '★' : '☆'}</span>
          </button>
          <button className="icon-btn" onClick={() => setConfirmDel(true)} aria-label="Foto löschen" data-testid="viewer-trash"><Icon name="trash" /></button>
        </div>
      </div>

      <div className="pv-stage" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} data-testid="viewer-stage">
        <div className="pv-track" style={{ transform: `translate(${dx}px, ${dy}px)`, transition: dx || dy ? 'none' : undefined }}>
          <FullImage key={p.id} photo={p} zoom={zoom} />
        </div>
        {i > 0 && <button className="pv-nav l" onClick={() => go(-1)} aria-label="Neueres Foto"><Icon name="back" /></button>}
        {i < list.length - 1 && <button className="pv-nav r" onClick={() => go(1)} aria-label="Älteres Foto" data-testid="viewer-next"><Icon name="chevron" /></button>}
      </div>

      <div className="pv-info">
        <div className="spread">
          <div>
            <div style={{ fontWeight: 700 }}>{fmtPhotoDate(p.date, true)}</div>
            <div className="small muted">
              {poseLabel(p.pose)}
              {p.bodyweightKg ? ` · ${fmtKg(p.bodyweightKg)} kg` : ''}
              {wo ? ` · nach ${wo.name}` : ''}
            </div>
          </div>
        </div>
        {editNote != null ? (
          <div className="row mt" style={{ gap: 8 }}>
            <input className="input" autoFocus maxLength={140} value={editNote} onChange={(e) => setEditNote(e.target.value)} aria-label="Notiz" />
            <button className="btn sm primary" onClick={() => { updatePhoto(p.id, { note: editNote.trim() || undefined }); setEditNote(null); }}>Sichern</button>
          </div>
        ) : (
          <button className="pv-note" onClick={() => setEditNote(p.note ?? '')}>{p.note ? `„${p.note}“` : '+ Notiz hinzufügen'}</button>
        )}
        <div className="pv-actions">
          {firstOfPose && firstOfPose.id !== p.id && <button className="btn sm" onClick={() => { closeViewer(); openCompare(firstOfPose.id, p.id); }} data-testid="viewer-compare">Mit Tag 1 vergleichen</button>}
          <button className="btn sm" onClick={() => exportToLibrary(p)}><Icon name="download" /> In Fotos</button>
          {!confirmDel && <button className="btn sm ghost" onClick={() => setConfirmDel(true)} data-testid="viewer-delete"><Icon name="trash" /> Löschen</button>}
        </div>
        {confirmDel && (
          <div className="pv-confirm" role="alertdialog" aria-label="Foto löschen?" data-testid="viewer-confirm">
            <div className="small"><b>Foto löschen?</b> Es liegt danach noch 30 Tage in „Zuletzt gelöscht“.</div>
            <div className="grid2">
              <button className="btn sm ghost" onClick={() => setConfirmDel(false)}>Abbrechen</button>
              <button className="btn sm danger" onClick={() => { const id = p.id; deletePhoto(id); setConfirmDel(false); haptic('warn'); toast('Foto gelöscht', { label: 'Rückgängig', run: () => restorePhoto(id) }, 6000); if (list.length <= 1) closeViewer(); }} data-testid="viewer-delete-confirm">Löschen</button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

function FullImage({ photo, zoom }: { photo: ProgressPhoto; zoom: { on: boolean; x: number; y: number } }) {
  const thumb = usePhotoUrl(photo.id, 'thumb');
  const full = usePhotoUrl(photo.id, 'full');
  const src = full ?? thumb;
  return src ? (
    <img className={'pv-img' + (full ? '' : ' loading')} src={src} alt={`Fortschrittsfoto vom ${fmtPhotoDate(photo.date)}`} draggable={false} style={{ transform: zoom.on ? 'scale(2.2)' : undefined, transformOrigin: `${zoom.x}% ${zoom.y}%` }} data-testid="viewer-img" />
  ) : (
    <div className="ph-skel pv-img" />
  );
}
