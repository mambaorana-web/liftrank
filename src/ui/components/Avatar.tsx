import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { getPhotoBlob, updateProfile, useAppState } from '../../app/store';
import { authenticate, isNative } from '../../native/bridge';
import { decodeImage } from '../../photos/process';
import type { ProgressPhoto } from '../../photos/types';
import { usePhotoUrl } from '../photos/media';
import { Camera, cameraAvailable } from './Camera';
import { haptic, Sheet, toast } from './kit';
import { Icon } from '../icons';

/** Gespeicherte Größe des Profilbilds (quadratisch, JPEG als data-URL im Profil → steckt automatisch im Backup) */
export const AVATAR_SIZE = 320;

type Drawable = HTMLCanvasElement | HTMLImageElement | ImageBitmap;
type Step = 'menu' | 'camera' | 'weg' | 'edit';

function dims(d: Drawable): { w: number; h: number } {
  if (typeof HTMLImageElement !== 'undefined' && d instanceof HTMLImageElement) return { w: d.naturalWidth, h: d.naturalHeight };
  return { w: d.width, h: d.height };
}

/** Quadratischer Ausschnitt (normalisiert) – Zoom 1 = größtmögliches Quadrat */
export function squareCrop(imgW: number, imgH: number, c: { cx: number; cy: number; z: number }) {
  const side = Math.min(imgW, imgH) / c.z;
  const w = side / imgW;
  const h = side / imgH;
  const cx = Math.min(Math.max(c.cx, w / 2), 1 - w / 2);
  const cy = Math.min(Math.max(c.cy, h / 2), 1 - h / 2);
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

/** Rundes Profilbild; ohne Bild ein Platzhalter mit Plus */
export function Avatar({ size = 64, onClick, label = 'Profilbild ändern' }: { size?: number; onClick?: () => void; label?: string }) {
  const s = useAppState();
  const src = s.profile.avatar;
  const initial = (s.profile.name ?? '').trim().charAt(0).toUpperCase();
  const inner = src ? (
    <img src={src} alt="" draggable={false} />
  ) : initial ? (
    <span className="av-initial" style={{ fontSize: size * 0.42 }}>{initial}</span>
  ) : (
    <Icon name="user" size={Math.round(size * 0.42)} />
  );
  if (!onClick) return <span className="avatar" style={{ width: size, height: size }} aria-hidden="true">{inner}</span>;
  return (
    <button className="avatar" style={{ width: size, height: size }} onClick={onClick} aria-label={label} data-testid="avatar">
      {inner}
      <span className="av-badge" aria-hidden="true"><Icon name={src ? 'edit' : 'plus'} size={13} stroke={2.6} /></span>
    </button>
  );
}

const CamIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
);
const PicIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="3" /><circle cx="9" cy="10" r="1.8" /><path d="m4 17 5-4.5 4 3.5 3-2.5 4 3.5" /></svg>
);

/** Profilbild wählen: Kamera, Mediathek, Datei oder ein Foto aus „Mein Weg“ – danach rund zuschneiden */
export function AvatarSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useAppState();
  const [step, setStep] = useState<Step>('menu');
  const [img, setImg] = useState<Drawable | null>(null);
  const libRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const photos = s.photos.filter((p) => !p.deletedAt).sort((a, b) => (a.date === b.date ? b.takenAt - a.takenAt : a.date < b.date ? 1 : -1));

  useEffect(() => {
    if (!open) return;
    setStep('menu');
    setImg(null);
  }, [open]);

  const loadBlob = async (b: Blob | null | undefined) => {
    if (!b) return;
    if (b instanceof File && !/^image\//.test(b.type) && !/\.(jpe?g|png|heic|heif|webp|gif)$/i.test(b.name)) return toast('Das ist kein Bild.');
    try {
      setImg((await decodeImage(b)) as Drawable);
      setStep('edit');
    } catch {
      toast('Dieses Bild kann nicht geöffnet werden. Versuch ein JPEG oder PNG.');
    }
  };
  const openCamera = () => {
    if (cameraAvailable()) setStep('camera');
    else camRef.current?.click();
  };
  const openWeg = async () => {
    // Die Fotos sind geschützt: in der App erst Face ID, wie beim Öffnen der Galerie
    if (s.photoSettings.lock && isNative()) {
      const r = await authenticate('Foto für dein Profilbild auswählen');
      if (r !== 'ok' && r !== 'unavailable') return;
    }
    setStep('weg');
  };
  const pickWeg = async (p: ProgressPhoto) => loadBlob(await getPhotoBlob(p.id, 'full'));
  const remove = () => {
    updateProfile({ avatar: undefined });
    toast('Profilbild entfernt');
    onClose();
  };

  const title = step === 'edit' ? 'Zuschneiden' : step === 'weg' ? 'Aus „Mein Weg“' : step === 'camera' ? 'Foto aufnehmen' : 'Profilbild';
  return (
    <Sheet open={open} onClose={onClose} title={title} wide tall={step !== 'menu'}>
      <input ref={libRef} type="file" accept="image/*" hidden data-testid="avatar-library" onChange={(e) => { loadBlob(e.target.files?.[0]); e.target.value = ''; }} />
      <input ref={fileRef} type="file" accept="image/*,.heic,.heif" hidden data-testid="avatar-file" onChange={(e) => { loadBlob(e.target.files?.[0]); e.target.value = ''; }} />
      <input ref={camRef} type="file" accept="image/*" capture="user" hidden onChange={(e) => { loadBlob(e.target.files?.[0]); e.target.value = ''; }} />

      {open && step === 'menu' && (
        <div className="stack" data-testid="avatar-menu">
          <div className="av-hero"><Avatar size={112} /></div>
          <div className="list card flush">
            <button className="list-item" onClick={openCamera} data-testid="avatar-camera"><span className="av-opt"><CamIcon /></span><div className="grow"><div className="title">Foto aufnehmen</div><div className="meta">Direkt mit der Kamera</div></div><Icon name="chevron" className="chev" /></button>
            <button className="list-item" onClick={() => libRef.current?.click()} data-testid="avatar-pick-library"><span className="av-opt"><PicIcon /></span><div className="grow"><div className="title">Aus der Mediathek</div><div className="meta">Ein Bild aus deinen Fotos</div></div><Icon name="chevron" className="chev" /></button>
            <button className="list-item" onClick={() => fileRef.current?.click()} data-testid="avatar-pick-file"><span className="av-opt"><Icon name="upload" size={20} /></span><div className="grow"><div className="title">Bild hochladen</div><div className="meta">Aus Dateien, iCloud oder vom PC</div></div><Icon name="chevron" className="chev" /></button>
            {photos.length > 0 && (
              <button className="list-item" onClick={openWeg} data-testid="avatar-pick-weg"><span className="av-opt"><Icon name="user" size={20} /></span><div className="grow"><div className="title">Aus „Mein Weg“</div><div className="meta">Eins deiner Fortschrittsfotos</div></div><Icon name="chevron" className="chev" /></button>
            )}
          </div>
          {s.profile.avatar && <button className="btn ghost block" style={{ color: 'var(--danger)' }} onClick={remove} data-testid="avatar-remove"><Icon name="trash" /> Profilbild entfernen</button>}
          <div className="tiny faint center">Das Bild bleibt nur auf diesem Gerät und steckt in deinem Backup.</div>
        </div>
      )}

      {open && step === 'camera' && (
        <Camera ghostId={null} onShot={(frame) => { setImg(frame); setStep('edit'); }} onFallback={() => { setStep('menu'); setTimeout(() => camRef.current?.click(), 50); }} onCancel={() => setStep('menu')} />
      )}

      {open && step === 'weg' && (
        <div className="stack">
          <div className="ph-grid">
            {photos.map((p) => <WegThumb key={p.id} photo={p} onPick={() => pickWeg(p)} />)}
          </div>
          <button className="btn ghost block" onClick={() => setStep('menu')}>Zurück</button>
        </div>
      )}

      {open && step === 'edit' && img && (
        <AvatarEditor
          img={img}
          onCancel={() => setStep('menu')}
          onSave={(url) => {
            updateProfile({ avatar: url });
            haptic('success');
            toast('Profilbild gespeichert');
            onClose();
          }}
        />
      )}
    </Sheet>
  );
}

function WegThumb({ photo, onPick }: { photo: ProgressPhoto; onPick: () => void }) {
  const url = usePhotoUrl(photo.id, 'thumb');
  return (
    <button className="ph-thumb" onClick={onPick} aria-label={`Foto vom ${photo.date} wählen`} data-testid="avatar-weg-thumb">
      {url ? <img src={url} alt="" loading="lazy" draggable={false} /> : <span className="ph-skel" />}
    </button>
  );
}

/** Rund zuschneiden: Bild mit dem Finger verschieben, mit zwei Fingern oder Regler zoomen */
function AvatarEditor({ img, onCancel, onSave }: { img: Drawable; onCancel: () => void; onSave: (dataUrl: string) => void }) {
  const { w: iw, h: ih } = dims(img);
  const [c, setC] = useState({ cx: 0.5, cy: 0.5, z: 1 });
  const view = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);
  const pinch = useRef<{ d: number; z: number } | null>(null);
  const r = squareCrop(iw, ih, c);

  // Vorschau einmal verkleinert als Bild-URL (große Kamerafotos ruckeln sonst beim Verschieben)
  const previewUrl = useMemo(() => {
    const k = Math.min(1, 1000 / Math.max(iw, ih));
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(iw * k));
    cv.height = Math.max(1, Math.round(ih * k));
    cv.getContext('2d')!.drawImage(img as CanvasImageSource, 0, 0, cv.width, cv.height);
    return cv.toDataURL('image/jpeg', 0.88);
  }, [img, iw, ih]);

  const down = (e: RPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), z: c.z };
      drag.current = null;
      return;
    }
    drag.current = { x: e.clientX, y: e.clientY, cx: r.x + r.w / 2, cy: r.y + r.h / 2 };
  };
  const move = (e: RPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const z = Math.min(5, Math.max(1, (pinch.current.z * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.current.d));
      setC((o) => ({ ...o, z }));
      return;
    }
    const d = drag.current;
    const el = view.current;
    if (!d || !el) return;
    const { width, height } = el.getBoundingClientRect();
    setC((o) => ({ ...o, cx: d.cx - ((e.clientX - d.x) / width) * r.w, cy: d.cy - ((e.clientY - d.y) / height) * r.h }));
  };
  const up = (e: RPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (pointers.current.size === 0) drag.current = null;
  };

  const save = () => {
    const out = document.createElement('canvas');
    out.width = AVATAR_SIZE;
    out.height = AVATAR_SIZE;
    const ctx = out.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img as CanvasImageSource, r.x * iw, r.y * ih, r.w * iw, r.h * ih, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
    onSave(out.toDataURL('image/jpeg', 0.86));
  };

  const dw = 100 / r.w;
  const dh = 100 / r.h;
  return (
    <div className="stack" data-testid="avatar-editor">
      <div className="av-crop-wrap">
        <div
          ref={view}
          className="av-crop"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onWheel={(e) => setC((o) => ({ ...o, z: Math.min(5, Math.max(1, o.z * (e.deltaY < 0 ? 1.08 : 0.93))) }))}
          aria-label="Bild verschieben, mit zwei Fingern zoomen"
        >
          <img src={previewUrl} alt="" draggable={false} style={{ width: `${dw}%`, height: `${dh}%`, left: `${-r.x * dw}%`, top: `${-r.y * dh}%` }} />
          <div className="av-mask" aria-hidden="true" />
        </div>
      </div>
      <label className="pe-range"><span>Zoom</span><input type="range" min={1} max={5} step={0.01} value={c.z} onChange={(e) => setC((o) => ({ ...o, z: Number(e.target.value) }))} data-testid="avatar-zoom" /></label>
      <div className="tiny faint center">Mit dem Finger verschieben · mit zwei Fingern zoomen</div>
      <div className="grid2">
        <button className="btn" onClick={onCancel}>Anderes Bild</button>
        <button className="btn primary" onClick={save} data-testid="avatar-save">Übernehmen</button>
      </div>
    </div>
  );
}
