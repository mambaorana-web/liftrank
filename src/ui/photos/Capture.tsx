import { useEffect, useMemo, useRef, useState, type KeyboardEvent as RKeyboardEvent, type PointerEvent as RPointerEvent } from 'react';
import { addPhoto, updatePhotoSettings, useAppState } from '../../app/store';
import { decodeImage, processImage } from '../../photos/process';
import { BRUSH_MAX, BRUSH_MIN, clampShape, COVER_STYLES, emptyCover, extendStroke, hasCover, newShape, renderCover, resizeTo, type Cover, type CoverKind, type CoverShape } from '../../photos/cover';
import { dayNumber, findLookback, localDate } from '../../photos/logic';
import { DEFAULT_POSES, POSE_LABEL, type AddPhotoResult, type ProgressPhoto } from '../../photos/types';
import { Camera, cameraAvailable } from '../components/Camera';
import { haptic, Segmented, Sheet, toast } from '../components/kit';
import { Icon } from '../icons';
import { play } from '../sound';
import { closeCapture, openCompare, openGallery, usePhotoUi } from './bus';
import { fmtPhotoDate, usePhotoUrl } from './media';
import '../photos.css';

type Drawable = HTMLCanvasElement | HTMLImageElement | ImageBitmap | HTMLVideoElement;
type Source = { kind: 'camera'; frame: HTMLCanvasElement } | { kind: 'file'; file: File };

export function poseLabel(p: string): string {
  return POSE_LABEL[p] ?? p;
}

export function allPoses(custom: string[]): string[] {
  return [...DEFAULT_POSES, ...custom.filter((c) => !(DEFAULT_POSES as readonly string[]).includes(c))];
}

/** Neuestes (nicht gelöschtes) Foto einer Pose – für das Geister-Bild */
export function latestOfPose(photos: ProgressPhoto[], pose: string): ProgressPhoto | null {
  let best: ProgressPhoto | null = null;
  for (const p of photos) if (!p.deletedAt && p.pose === pose && (!best || p.date > best.date || (p.date === best.date && p.takenAt > best.takenAt))) best = p;
  return best;
}

/** Ablauf: Pose wählen → Kamera oder Mediathek → zuschneiden & bearbeiten → speichern (Coins) */
export function CaptureSheet() {
  const ui = usePhotoUi();
  const s = useAppState();
  const open = !!ui.capture;
  const [step, setStep] = useState<'start' | 'camera' | 'edit' | 'done'>('start');
  const [pose, setPose] = useState(s.photoSettings.lastPose ?? 'vorne');
  const [source, setSource] = useState<Source | null>(null);
  const [result, setResult] = useState<AddPhotoResult | null>(null);
  const [newPose, setNewPose] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setStep('start');
    setSource(null);
    setResult(null);
    setPose(ui.capture?.pose ?? s.photoSettings.lastPose ?? 'vorne');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const poses = allPoses(s.photoSettings.customPoses);
  const ghost = latestOfPose(s.photos, pose);
  const close = () => closeCapture();

  const pickFile = (f: File | undefined) => {
    if (!f) return;
    if (!/^image\//.test(f.type) && !/\.(jpe?g|png|heic|heif|webp)$/i.test(f.name)) return toast('Das ist kein Bild.');
    setSource({ kind: 'file', file: f });
    setStep('edit');
  };

  const addPose = () => {
    const name = newPose.trim().slice(0, 20);
    if (!name) return;
    if (!poses.some((p) => poseLabel(p).toLowerCase() === name.toLowerCase())) updatePhotoSettings({ customPoses: [...s.photoSettings.customPoses, name] });
    setPose(name);
    setNewPose('');
  };

  return (
    <Sheet open={open} onClose={close} title={step === 'done' ? 'Gespeichert' : step === 'edit' ? 'Zuschneiden' : 'Fortschrittsfoto'} wide tall>
      <input ref={fileRef} type="file" accept="image/*" hidden data-testid="photo-file" onChange={(e) => { pickFile(e.target.files?.[0]); e.target.value = ''; }} />
      {open && step === 'start' && (
        <div className="stack" data-testid="capture-start">
          <div>
            <div className="small muted" style={{ marginBottom: 8 }}>Pose – immer gleich stehen macht die Bilder vergleichbar</div>
            <div className="row wrap" style={{ gap: 8 }}>
              {poses.map((p) => (
                <button key={p} className={'chip pose-chip' + (pose === p ? ' accent' : '')} onClick={() => setPose(p)} aria-pressed={pose === p}>{poseLabel(p)}</button>
              ))}
            </div>
            <div className="row mt" style={{ gap: 8 }}>
              <input className="input" placeholder="Eigene Pose, z. B. Schulter" value={newPose} maxLength={20} onChange={(e) => setNewPose(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addPose()} aria-label="Eigene Pose" />
              <button className="btn" onClick={addPose} disabled={!newPose.trim()} aria-label="Pose hinzufügen"><Icon name="plus" /></button>
            </div>
          </div>
          {ghost && <GhostHint photo={ghost} />}
          {cameraAvailable() && <button className="btn primary block" onClick={() => setStep('camera')} data-testid="open-camera"><Icon name="spark" /> Kamera öffnen</button>}
          <button className={'btn block' + (cameraAvailable() ? '' : ' primary')} onClick={() => fileRef.current?.click()} data-testid="pick-photo"><Icon name="upload" /> {cameraAvailable() ? 'Aus der Mediathek wählen' : 'Foto machen oder auswählen'}</button>
          <div className="tip-box">
            <b>Tipps für vergleichbare Bilder</b>
            <ul>
              <li>Gleiches Licht und gleicher Ort – am besten direkt nach dem Training.</li>
              <li>Handy auf Brusthöhe, gleicher Abstand. Der Selbstauslöser hilft.</li>
              <li>Gleiche Kleidung, entspannt stehen.</li>
            </ul>
          </div>
        </div>
      )}
      {open && step === 'camera' && (
        <Camera ghostId={ghost?.id ?? null} onShot={(frame) => { setSource({ kind: 'camera', frame }); setStep('edit'); }} onFallback={() => { setStep('start'); setTimeout(() => fileRef.current?.click(), 50); }} onCancel={() => setStep('start')} />
      )}
      {open && step === 'edit' && source && (
        <Editor
          source={source}
          pose={pose}
          workoutId={ui.capture?.workoutId}
          onRetake={() => { setSource(null); setStep(source.kind === 'camera' ? 'camera' : 'start'); if (source.kind === 'file') setTimeout(() => fileRef.current?.click(), 50); }}
          onSaved={(r) => { setResult(r); setStep('done'); }}
        />
      )}
      {open && step === 'done' && result && <Done result={result} onClose={close} />}
    </Sheet>
  );
}

function GhostHint({ photo }: { photo: ProgressPhoto }) {
  const url = usePhotoUrl(photo.id, 'thumb');
  return (
    <div className="row ghost-hint">
      {url ? <img src={url} alt="" className="thumb-sm blurred" /> : <span className="thumb-sm" />}
      <div className="small muted grow">Dein letztes Foto dieser Pose vom {fmtPhotoDate(photo.date)} liegt in der Kamera halb durchsichtig darüber.</div>
    </div>
  );
}

// ---------------------------------------------------------------- Bearbeiten
interface Crop { cx: number; cy: number; z: number }
type CoverTool = 'shapes' | 'brush' | 'erase';
type DragMode = 'pan' | 'move' | 'size' | 'paint';
const COVER_HINT: Record<CoverTool, string> = {
  shapes: 'Form antippen und ziehen · goldener Punkt an der Ecke ändert die Größe · Bild mit zwei Fingern zoomen',
  brush: 'Mit dem Finger über alles malen, was verdeckt werden soll · zwei Finger zoomen',
  erase: 'Über Verdecktes malen, um es wieder sichtbar zu machen',
};

/** Bild wie in process.ts drehen/spiegeln – für die Vorschau (max. 1200 px) */
function rotatedPreview(src: Drawable, rotate: 0 | 90 | 180 | 270, mirror: boolean): HTMLCanvasElement {
  const sw = (src as HTMLVideoElement).videoWidth || (src as HTMLImageElement).naturalWidth || (src as HTMLCanvasElement).width;
  const sh = (src as HTMLVideoElement).videoHeight || (src as HTMLImageElement).naturalHeight || (src as HTMLCanvasElement).height;
  const turned = rotate === 90 || rotate === 270;
  const rw = turned ? sh : sw;
  const rh = turned ? sw : sh;
  const k = Math.min(1, 1200 / Math.max(rw, rh));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(rw * k));
  c.height = Math.max(1, Math.round(rh * k));
  const m = c.getContext('2d')!;
  m.translate(c.width / 2, c.height / 2);
  if (mirror) m.scale(-1, 1);
  m.rotate((rotate * Math.PI) / 180);
  const dw = turned ? c.height : c.width;
  const dh = turned ? c.width : c.height;
  m.drawImage(src as CanvasImageSource, -dw / 2, -dh / 2, dw, dh);
  return c;
}

const ASPECT = 3 / 4;
/** Ausschnittgröße (normalisiert) bei Zoom 1: das 3:4-Fenster füllt das Bild vollständig aus */
export function baseCrop(imgAspect: number): { w: number; h: number } {
  return imgAspect > ASPECT ? { w: ASPECT / imgAspect, h: 1 } : { w: 1, h: imgAspect / ASPECT };
}
export function cropFrom(c: Crop, imgAspect: number): { x: number; y: number; w: number; h: number } {
  const b = baseCrop(imgAspect);
  const w = b.w / c.z;
  const h = b.h / c.z;
  const cx = Math.min(Math.max(c.cx, w / 2), 1 - w / 2);
  const cy = Math.min(Math.max(c.cy, h / 2), 1 - h / 2);
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

function Editor({ source, pose, workoutId, onRetake, onSaved }: { source: Source; pose: string; workoutId?: string; onRetake: () => void; onSaved: (r: AddPhotoResult) => void }) {
  const today = localDate(new Date());
  const fileDate = source.kind === 'file' && source.file.lastModified ? localDate(new Date(source.file.lastModified)) : today;
  const [drawable, setDrawable] = useState<Drawable | null>(null);
  const [rotate, setRotate] = useState<0 | 90 | 180 | 270>(0);
  const [mirror, setMirror] = useState(false);
  const [bright, setBright] = useState(0);
  const [crop, setCrop] = useState<Crop>({ cx: 0.5, cy: 0.5, z: 1 });
  const [face, setFace] = useState(false);
  const [cover, setCover] = useState<Cover>(() => emptyCover());
  const [hist, setHist] = useState<Cover[]>([]);
  const [tool, setTool] = useState<CoverTool>('shapes');
  const [sel, setSel] = useState<string | null>(null);
  const [brush, setBrush] = useState(0.05);
  const coverRef = useRef<HTMLCanvasElement>(null);
  const [date, setDate] = useState(fileDate > today ? today : fileDate);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const view = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; cx: number; cy: number; mode: DragMode; start?: CoverShape; before?: Cover; moved?: boolean } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; z: number } | null>(null);

  useEffect(() => {
    let alive = true;
    if (source.kind === 'camera') setDrawable(source.frame);
    else
      decodeImage(source.file)
        .then((d) => alive && setDrawable(d as Drawable))
        .catch(() => alive && setError('Dieses Bild kann nicht geöffnet werden. Versuch ein anderes (JPEG oder PNG).'));
    return () => {
      alive = false;
    };
  }, [source]);

  const preview = useMemo(() => (drawable ? rotatedPreview(drawable, rotate, mirror) : null), [drawable, rotate, mirror]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!preview) return;
    let url: string | null = null;
    let alive = true;
    preview.toBlob((b) => {
      if (!b || !alive) return;
      url = URL.createObjectURL(b);
      setPreviewUrl(url);
    }, 'image/jpeg', 0.85);
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [preview]);
  useEffect(() => setCrop((c) => ({ ...c, cx: 0.5, cy: 0.5 })), [rotate]);

  const aspect = preview ? preview.width / preview.height : ASPECT;
  const r = cropFrom(crop, aspect);

  // ---- Verbergen: Verlauf, Formen, Pinsel
  const remember = (c: Cover) => setHist((h) => [...h.slice(-29), c]);
  const change = (next: Cover) => {
    remember(cover);
    setCover(next);
  };
  const addShape = (kind: CoverKind) => {
    const sh = newShape(kind, cover.shapes.length);
    change({ ...cover, shapes: [...cover.shapes, sh] });
    setSel(sh.id);
    haptic('tap');
  };
  const removeShape = (id: string) => {
    change({ ...cover, shapes: cover.shapes.filter((x) => x.id !== id) });
    setSel(null);
  };
  const putShape = (sh: CoverShape) => setCover((c) => ({ ...c, shapes: c.shapes.map((x) => (x.id === sh.id ? sh : x)) }));
  const undo = () => {
    if (!hist.length) return;
    setCover(hist[hist.length - 1]);
    setHist(hist.slice(0, -1));
    setSel(null);
  };
  const clearAll = () => {
    change({ ...cover, shapes: [], strokes: [] });
    setSel(null);
  };
  const toggleFace = () => {
    const on = !face;
    setFace(on);
    if (on && !hasCover(cover)) {
      // Startvorschlag: ein Oval oben in der Mitte – danach frei verschieben, vergrößern, ergänzen
      const sh = newShape('oval');
      setCover((c) => ({ ...c, shapes: [sh], strokes: [] }));
      setSel(sh.id);
      setTool('shapes');
    }
  };
  const keyShape = (e: RKeyboardEvent<HTMLDivElement>, sh: CoverShape) => {
    const st = e.shiftKey ? 0.05 : 0.01;
    const moves: Record<string, Partial<CoverShape>> = {
      ArrowLeft: { cx: sh.cx - st }, ArrowRight: { cx: sh.cx + st }, ArrowUp: { cy: sh.cy - st }, ArrowDown: { cy: sh.cy + st },
      '+': { w: sh.w * 1.08, h: sh.h * 1.08 }, '-': { w: sh.w / 1.08, h: sh.h / 1.08 },
    };
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      return removeShape(sh.id);
    }
    const m = moves[e.key];
    if (!m) return;
    e.preventDefault();
    change({ ...cover, shapes: cover.shapes.map((x) => (x.id === sh.id ? clampShape({ ...sh, ...m }) : x)) });
  };
  const toLocal = (e: { clientX: number; clientY: number }) => {
    const b = view.current!.getBoundingClientRect();
    return { px: (e.clientX - b.left) / b.width, py: (e.clientY - b.top) / b.height, hOverW: b.height / b.width };
  };

  const onDown = (e: RPointerEvent<HTMLElement>, mode: DragMode, id?: string) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      // zweiter Finger = Zoomen; ein gerade begonnener Pinselstrich wird verworfen
      const d = drag.current;
      if (d?.mode === 'paint' && d.before) {
        setCover(d.before);
        setHist((h) => h.slice(0, -1));
      }
      const [a, b] = [...pointers.current.values()];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), z: crop.z };
      drag.current = null;
      return;
    }
    let m = mode;
    if (m === 'pan' && face && tool !== 'shapes') m = 'paint';
    else if (m === 'pan' && face) setSel(null);
    const base = { x: e.clientX, y: e.clientY, cx: r.x + r.w / 2, cy: r.y + r.h / 2, mode: m, before: cover };
    if (m === 'move' || m === 'size') {
      const start = cover.shapes.find((x) => x.id === id);
      if (!start) return;
      setSel(start.id);
      drag.current = { ...base, start };
      return;
    }
    if (m === 'paint') {
      const { px, py } = toLocal(e);
      remember(cover);
      setCover({ ...cover, strokes: [...cover.strokes, { r: brush, pts: [px, py], erase: tool === 'erase' }] });
    }
    drag.current = base;
  };
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const el = view.current;
    if (!el) return;
    if (pinch.current && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const z = Math.min(4, Math.max(1, (pinch.current.z * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.current.d));
      setCrop((c) => ({ ...c, z }));
      return;
    }
    const d = drag.current;
    if (!d) return;
    const { width, height } = el.getBoundingClientRect();
    if ((d.mode === 'move' || d.mode === 'size') && d.start) {
      if (!d.moved) {
        d.moved = true; // Verlauf erst beim ersten echten Verschieben – bloßes Antippen wählt nur aus
        if (d.before) remember(d.before);
      }
      if (d.mode === 'move') putShape(clampShape({ ...d.start, cx: d.start.cx + (e.clientX - d.x) / width, cy: d.start.cy + (e.clientY - d.y) / height }));
      else {
        const { px, py } = toLocal(e);
        putShape(resizeTo(d.start, px, py));
      }
      return;
    }
    if (d.mode === 'paint') {
      const { px, py, hOverW } = toLocal(e);
      setCover((c) => {
        const st = c.strokes[c.strokes.length - 1];
        if (!st) return c;
        const next = extendStroke(st, px, py, hOverW);
        return next === st ? c : { ...c, strokes: [...c.strokes.slice(0, -1), next] };
      });
      return;
    }
    // Bild folgt dem Finger: Ausschnitt wandert in Gegenrichtung
    const cx = d.cx - ((e.clientX - d.x) / width) * r.w;
    const cy = d.cy - ((e.clientY - d.y) / height) * r.h;
    setCrop((c) => ({ ...c, cx, cy }));
  };
  const onUp = (e: RPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (pointers.current.size === 0) drag.current = null;
  };

  // Live-Vorschau der Verdeckung: dieselbe Rechnung wie beim Speichern, nur in Bildschirmgröße
  useEffect(() => {
    const cv = coverRef.current;
    const el = view.current;
    if (!cv || !el) return;
    const raf = requestAnimationFrame(() => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(el.clientWidth * dpr));
      const h = Math.max(1, Math.round(el.clientHeight * dpr));
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
      }
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);
      if (!face || !preview || !hasCover(cover)) return;
      const base = document.createElement('canvas');
      base.width = w;
      base.height = h;
      base.getContext('2d')!.drawImage(preview, r.x * preview.width, r.y * preview.height, r.w * preview.width, r.h * preview.height, 0, 0, w, h);
      const layer = renderCover(base, cover);
      if (layer) ctx.drawImage(layer, 0, 0);
    });
    return () => cancelAnimationFrame(raf);
  }, [face, preview, cover, r.x, r.y, r.w, r.h]);

  const save = async () => {
    if (!drawable || saving) return;
    setSaving(true);
    try {
      const out = await processImage(source.kind === 'file' ? source.file : source.frame, { crop: r, rotate, mirror, brightness: bright, cover: face && hasCover(cover) ? cover : null });
      const takenAt = source.kind === 'file' && date === fileDate && source.file.lastModified ? source.file.lastModified : date === today ? Date.now() : new Date(`${date}T12:00:00`).getTime();
      const res = await addPhoto({ date, takenAt, pose, full: out.full, thumb: out.thumb, width: out.width, height: out.height, workoutId: date === today ? workoutId : undefined, note: note.trim() || undefined, fromLibrary: source.kind === 'file' });
      haptic('success', res.coins ? 'coin' : 'success');
      if (res.coins) toast(`+${res.coins} Coins fürs Fortschrittsfoto`);
      else if (date === today) toast('Gespeichert. Heute schon belohnt – morgen gibt’s wieder Coins.');
      else toast('Gespeichert. Coins gibt es nur für Fotos von heute.');
      if (res.milestone) setTimeout(() => play('unlock'), 500);
      onSaved(res);
    } catch (e) {
      setError((e as Error).message || 'Speichern hat nicht geklappt.');
      setSaving(false);
    }
  };

  if (error) {
    return (
      <div className="stack">
        <div className="banner warn"><Icon name="alert" /><div className="grow small">{error}</div></div>
        <button className="btn block" onClick={onRetake}>Anderes Bild</button>
      </div>
    );
  }

  const dispW = 100 / r.w;
  const dispH = 100 / r.h;
  return (
    <div className="stack" data-testid="photo-editor">
      <div className="pe-wrap">
        <div ref={view} className={'pe-view' + (face && tool !== 'shapes' ? ' painting' : '')} onPointerDown={(e) => onDown(e, 'pan')} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onWheel={(e) => setCrop((c) => ({ ...c, z: Math.min(4, Math.max(1, c.z * (e.deltaY < 0 ? 1.08 : 0.93))) }))} aria-label="Bild verschieben, mit zwei Fingern zoomen">
          {previewUrl ? (
            <img src={previewUrl} alt="" draggable={false} style={{ width: `${dispW}%`, height: `${dispH}%`, left: `${-r.x * dispW}%`, top: `${-r.y * dispH}%`, filter: bright ? `brightness(${1 + bright})` : undefined }} />
          ) : (
            <div className="cam-wait">Bild wird geladen …</div>
          )}
          <canvas ref={coverRef} className="pe-cover" style={{ filter: bright ? `brightness(${1 + bright})` : undefined }} aria-hidden="true" data-testid="cover-preview" />
          <div className="pe-thirds" aria-hidden="true" />
          {face && tool === 'shapes' && cover.shapes.map((sh) => (
            <div
              key={sh.id}
              className={'pe-shape ' + sh.kind + (sel === sh.id ? ' sel' : '')}
              style={{ left: `${(sh.cx - sh.w / 2) * 100}%`, top: `${(sh.cy - sh.h / 2) * 100}%`, width: `${sh.w * 100}%`, height: `${sh.h * 100}%` }}
              onPointerDown={(e) => onDown(e, 'move', sh.id)}
              onKeyDown={(e) => keyShape(e, sh)}
              onFocus={() => setSel(sh.id)}
              tabIndex={0}
              role="button"
              aria-label={`${sh.kind === 'oval' ? 'Oval' : 'Balken'} – ziehen zum Verschieben, Pfeiltasten bewegen, Plus/Minus ändert die Größe, Entf löscht`}
              data-testid="cover-shape"
            >
              {sel === sh.id && (
                <>
                  <button type="button" className="pe-del" onPointerDown={(e) => e.stopPropagation()} onClick={() => removeShape(sh.id)} aria-label="Form entfernen" data-testid="cover-remove">
                    <Icon name="x" size={14} />
                  </button>
                  <span className="pe-handle" onPointerDown={(e) => onDown(e, 'size', sh.id)} aria-hidden="true" data-testid="cover-handle" />
                </>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="pe-tools">
        <button className="btn sm" onClick={() => setRotate(((rotate + 90) % 360) as 0 | 90 | 180 | 270)}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M20 4v4h-4" /></svg> Drehen</button>
        <button className={'btn sm' + (mirror ? ' primary' : '')} onClick={() => setMirror(!mirror)} aria-pressed={mirror}>Spiegeln</button>
        <button className={'btn sm' + (face ? ' primary' : '')} onClick={toggleFace} aria-pressed={face} data-testid="face-toggle">Verbergen</button>
      </div>
      <label className="pe-range"><span>Zoom</span><input type="range" min={1} max={4} step={0.01} value={crop.z} onChange={(e) => setCrop((c) => ({ ...c, z: Number(e.target.value) }))} /></label>
      <label className="pe-range"><span>Helligkeit</span><input type="range" min={-0.3} max={0.3} step={0.02} value={bright} onChange={(e) => setBright(Number(e.target.value))} /></label>
      {face && (
        <div className="pe-cover-panel" data-testid="cover-panel">
          <Segmented label="Werkzeug" value={tool} onChange={(v) => { setTool(v); setSel(null); }} options={[{ value: 'shapes', label: 'Formen' }, { value: 'brush', label: 'Pinsel' }, { value: 'erase', label: 'Radierer' }]} />
          {tool === 'shapes' ? (
            <div className="grid2">
              <button className="btn sm" onClick={() => addShape('oval')} data-testid="cover-add-oval"><span className="cv-ico oval" aria-hidden="true" /> Oval</button>
              <button className="btn sm" onClick={() => addShape('bar')} data-testid="cover-add-bar"><span className="cv-ico bar" aria-hidden="true" /> Balken</button>
            </div>
          ) : (
            <label className="pe-range">
              <span>Pinselgröße</span>
              <input type="range" min={BRUSH_MIN} max={BRUSH_MAX} step={0.005} value={brush} onChange={(e) => setBrush(Number(e.target.value))} data-testid="cover-brush" />
              <i className="cv-dot" style={{ width: 8 + brush * 220, height: 8 + brush * 220 }} aria-hidden="true" />
            </label>
          )}
          <div className="tiny faint center">{COVER_HINT[tool]}</div>
          <div className="cv-styles" role="group" aria-label="Aussehen der Verdeckung">
            {COVER_STYLES.map((st) => (
              <button key={st.id} className={'chip cv-style' + (cover.style === st.id ? ' accent' : '')} aria-pressed={cover.style === st.id} onClick={() => setCover((c) => ({ ...c, style: st.id }))} data-testid={`cover-style-${st.id}`}>
                <span className={'cv-sw ' + st.id} aria-hidden="true" />
                {st.label}
              </button>
            ))}
          </div>
          <div className="grid2">
            <button className="btn sm ghost" onClick={undo} disabled={!hist.length} data-testid="cover-undo">Rückgängig</button>
            <button className="btn sm ghost" onClick={clearAll} disabled={!cover.shapes.length && !cover.strokes.length} data-testid="cover-clear">Alles entfernen</button>
          </div>
        </div>
      )}

      <div className="grid2">
        <label className="field">
          <span>Datum</span>
          <input className="input" type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} disabled={source.kind === 'camera'} data-testid="photo-date" />
        </label>
        <div className="field">
          <span>Pose</span>
          <div className="input" style={{ display: 'flex', alignItems: 'center' }}>{poseLabel(pose)}</div>
        </div>
      </div>
      {date !== today && <div className="tiny faint">Coins gibt es nur für Fotos mit dem heutigen Datum.</div>}
      <label className="field">
        <span>Notiz (optional)</span>
        <input className="input" value={note} maxLength={140} placeholder="z. B. Push-Tag, gut gepumpt" onChange={(e) => setNote(e.target.value)} data-testid="photo-note" />
      </label>
      <div className="grid2">
        <button className="btn" onClick={onRetake} disabled={saving}>Nochmal</button>
        <button className="btn primary" onClick={save} disabled={!previewUrl || saving} data-testid="photo-save">{saving ? 'Speichert …' : 'Behalten'}</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Fertig
function Done({ result, onClose }: { result: AddPhotoResult; onClose: () => void }) {
  const s = useAppState();
  const p = result.photo;
  const url = usePhotoUrl(p.id, 'thumb');
  const today = localDate(new Date());
  const back = p.date === today ? [365, 90, 30].map((d) => ({ d, photo: findLookback(s.photos, p.pose, today, d) })).find((x) => x.photo && x.photo.id !== p.id) : undefined;
  return (
    <div className="stack" data-testid="photo-done">
      <div className="done-hero">
        {url && <img src={url} alt="Dein neues Foto" />}
        <div>
          <div className="serif" style={{ fontSize: 24 }}>Tag {dayNumber(s.photos, p.date)} deines Wegs</div>
          <div className="muted small">{fmtPhotoDate(p.date, true)} · {poseLabel(p.pose)}</div>
          {result.coins > 0 ? (
            <div className="coin-line" data-testid="photo-coins"><b className="gold-text">+{result.coins} Coins</b> fürs Dranbleiben</div>
          ) : (
            <div className="small muted mt" data-testid="photo-nocoins">{p.date === today ? 'Heute schon belohnt – morgen gibt’s wieder Coins.' : 'Coins gibt es nur für Fotos von heute.'}</div>
          )}
        </div>
      </div>
      {result.milestone && (
        <div className="banner"><Icon name="trophy" /><div className="grow small"><b>{result.milestone.days} Foto-Tage!</b> Stark durchgezogen – <b className="gold-text">+{result.milestone.coins} Coins</b> extra.</div></div>
      )}
      {back?.photo && <LookbackCard days={back.d} then={back.photo} now={p} />}
      <button className="btn primary block" onClick={onClose} data-testid="photo-finish">Fertig</button>
      <button className="btn ghost block" onClick={() => { onClose(); openGallery(); }} data-testid="open-gallery-after">Zur Galerie</button>
    </div>
  );
}

export function LookbackCard({ days, then, now, blur }: { days: number; then: ProgressPhoto; now: ProgressPhoto; blur?: boolean }) {
  const a = usePhotoUrl(then.id, 'thumb');
  const b = usePhotoUrl(now.id, 'thumb');
  const label = days === 365 ? 'Vor einem Jahr' : `Vor ${days} Tagen`;
  return (
    <div className="card lookback" data-testid="lookback">
      <div className="spread"><b>{label}</b><span className="tiny muted">{fmtPhotoDate(then.date)}</span></div>
      <div className="lb-pair">
        {a ? <img src={a} alt={label} className={blur ? 'blurred' : undefined} /> : <span />}
        {b ? <img src={b} alt="Heute" className={blur ? 'blurred' : undefined} /> : <span />}
      </div>
      <button className="btn sm block" onClick={() => { closeCapture(); openGallery(); openCompare(then.id, now.id); }} data-testid="lookback-compare">Vergleichen</button>
    </div>
  );
}
