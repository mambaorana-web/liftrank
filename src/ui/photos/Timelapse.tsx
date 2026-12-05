import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getPhotoBlob, useAppState } from '../../app/store';
import { saveToPhotos } from '../../native/bridge';
import type { ProgressPhoto } from '../../photos/types';
import { toast } from '../components/kit';
import { Icon } from '../icons';
import { saveFile } from '../share';
import { closeTimelapse, usePhotoUi, mayShow } from './bus';
import { poseLabel } from './Capture';
import { fmtPhotoDate } from './media';
import '../photos.css';

const W = 720;
const H = 960;
/** höchstens so viele Bilder laden (Speicher auf dem iPhone) – bei mehr Fotos gleichmäßig auswählen */
export const MAX_FRAMES = 120;

export function pickFrames<T>(list: T[], max = MAX_FRAMES): T[] {
  if (list.length <= max) return list;
  const out: T[] = [];
  for (let i = 0; i < max; i++) out.push(list[Math.round((i * (list.length - 1)) / (max - 1))]);
  return out;
}

function recorderMime(): string | null {
  if (typeof MediaRecorder === 'undefined' || typeof HTMLCanvasElement.prototype.captureStream !== 'function') return null;
  for (const m of ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']) if (MediaRecorder.isTypeSupported?.(m)) return m;
  return null;
}

function drawFrame(ctx: CanvasRenderingContext2D, img: ImageBitmap | HTMLImageElement, p: ProgressPhoto, n: number, total: number) {
  ctx.fillStyle = '#0b0e22';
  ctx.fillRect(0, 0, W, H);
  const iw = (img as ImageBitmap).width || (img as HTMLImageElement).naturalWidth;
  const ih = (img as ImageBitmap).height || (img as HTMLImageElement).naturalHeight;
  const k = Math.max(W / iw, H / ih);
  ctx.drawImage(img, (W - iw * k) / 2, (H - ih * k) / 2, iw * k, ih * k);
  const g = ctx.createLinearGradient(0, H - 170, 0, H);
  g.addColorStop(0, 'rgba(11,14,34,0)');
  g.addColorStop(1, 'rgba(11,14,34,0.85)');
  ctx.fillStyle = g;
  ctx.fillRect(0, H - 170, W, 170);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#F5EEDF';
  ctx.font = "600 44px ui-serif, 'New York', Georgia, serif";
  ctx.fillText(fmtPhotoDate(p.date), W / 2, H - 62);
  ctx.fillStyle = 'rgba(234,215,168,0.85)';
  ctx.font = '500 24px -apple-system, system-ui, sans-serif';
  ctx.fillText(`${n} / ${total}`, W / 2, H - 24);
}

/** Zeitraffer: alle Fotos einer Pose als Daumenkino (2–12 Bilder/s), optional als Video in die eigene Mediathek */
export function PhotoTimelapse() {
  const ui = usePhotoUi();
  const s = useAppState();
  const t = ui.timelapse;
  const list = t ? pickFrames(s.photos.filter((p) => !p.deletedAt && p.pose === t.pose).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.takenAt - b.takenAt))) : [];
  const canvas = useRef<HTMLCanvasElement>(null);
  const frames = useRef<(ImageBitmap | HTMLImageElement)[]>([]);
  const [loaded, setLoaded] = useState(0);
  const [fps, setFps] = useState(4);
  const [playing, setPlaying] = useState(true);
  const [frame, setFrame] = useState(0);
  const [recording, setRecording] = useState(false);
  const isOpen = !!t;
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      closeTimelapse();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [isOpen]);
  const mime = recorderMime();
  const key = list.map((p) => p.id).join(',');

  // Bilder laden (Vollbilder, nacheinander)
  useEffect(() => {
    if (!t) return;
    let alive = true;
    frames.current = [];
    setLoaded(0);
    setFrame(0);
    (async () => {
      for (const p of list) {
        const b = await getPhotoBlob(p.id, 'full').catch(() => null);
        if (!alive) return;
        if (!b) continue;
        let img: ImageBitmap | HTMLImageElement;
        try {
          img = await createImageBitmap(b);
        } catch {
          const url = URL.createObjectURL(b);
          const el = new Image();
          el.src = url;
          await el.decode().catch(() => undefined);
          URL.revokeObjectURL(url);
          img = el;
        }
        if (!alive) return;
        frames.current.push(img);
        setLoaded(frames.current.length);
      }
    })();
    return () => {
      alive = false;
      for (const f of frames.current) if ('close' in f) (f as ImageBitmap).close();
      frames.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t?.pose, key]);

  // Abspielen
  useEffect(() => {
    if (!playing || recording || loaded < 1) return;
    const id = setInterval(() => setFrame((f) => (f + 1) % Math.max(1, frames.current.length)), 1000 / fps);
    return () => clearInterval(id);
  }, [playing, fps, loaded, recording]);

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    const img = frames.current[frame];
    if (ctx && img && list[frame]) drawFrame(ctx, img, list[frame], frame + 1, list.length);
  }, [frame, loaded, key]);

  if (!t) return null;
  if (!mayShow(ui, s.photoSettings.lock) || !s.photoSettings.introSeen) return null;

  const exportVideo = async () => {
    if (!mime || !canvas.current || recording) return;
    if (!window.confirm('Das Video landet in deiner Mediathek. Von dort lässt es sich leichter versehentlich teilen. Trotzdem sichern?')) return;
    const c = canvas.current;
    const ctx = c.getContext('2d')!;
    setRecording(true);
    try {
      const stream = c.captureStream(30);
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000 });
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      const done = new Promise<void>((res) => (rec.onstop = () => res()));
      rec.start(250);
      for (let i = 0; i < frames.current.length; i++) {
        drawFrame(ctx, frames.current[i], list[i], i + 1, list.length);
        await new Promise((r) => setTimeout(r, 1000 / fps));
      }
      await new Promise((r) => setTimeout(r, 600)); // letztes Bild kurz stehen lassen
      rec.stop();
      stream.getTracks().forEach((x) => x.stop());
      await done;
      const blob = new Blob(chunks, { type: mime.split(';')[0] });
      const ext = mime.includes('mp4') ? 'mp4' : 'webm';
      const name = `liftrank-zeitraffer-${poseLabel(t.pose).toLowerCase()}.${ext}`;
      const r = await saveToPhotos(name, new Uint8Array(await blob.arrayBuffer()), 'video');
      if (r === true) toast('Zeitraffer in Fotos gesichert');
      else if (r === 'unavailable') await saveFile(name, blob, blob.type);
      else toast('Speichern hat nicht geklappt – erlaube LiftRank den Zugriff auf Fotos.');
    } catch {
      toast('Video konnte nicht erstellt werden.');
    } finally {
      setRecording(false);
    }
  };

  return createPortal(
    <div className="pv" role="dialog" aria-modal="true" aria-label="Zeitraffer" data-testid="photo-timelapse">
      <div className="pv-top">
        <button className="icon-btn" onClick={closeTimelapse} aria-label="Schließen"><Icon name="x" /></button>
        <div className="pv-title"><div className="serif">Zeitraffer</div><div className="tiny muted">{poseLabel(t.pose)} · {list.length} Fotos</div></div>
        <span style={{ width: 44 }} />
      </div>
      <div className="tl-stage">
        <canvas ref={canvas} width={W} height={H} className="tl-canvas" data-testid="timelapse-canvas" data-frame={frame} />
        {loaded < list.length && <div className="tl-loading">Lädt {loaded}/{list.length} …</div>}
      </div>
      <div className="pv-info">
        <div className="row" style={{ gap: 10 }}>
          <button className="btn sm" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause' : 'Abspielen'} data-testid="timelapse-play">{playing ? 'Pause' : <><Icon name="play" /> Abspielen</>}</button>
          <label className="pe-range grow" style={{ margin: 0 }}>
            <span>{fps} Bilder/s</span>
            <input type="range" min={2} max={12} step={1} value={fps} onChange={(e) => setFps(Number(e.target.value))} aria-label="Geschwindigkeit" />
          </label>
        </div>
        <input className="tl-scrub" type="range" min={0} max={Math.max(0, loaded - 1)} value={Math.min(frame, Math.max(0, loaded - 1))} onChange={(e) => { setPlaying(false); setFrame(Number(e.target.value)); }} aria-label="Bild wählen" />
        {mime && <button className="btn sm block" onClick={exportVideo} disabled={recording || loaded < list.length}>{recording ? 'Video wird erstellt …' : <><Icon name="download" /> Als Video in Fotos sichern</>}</button>}
      </div>
    </div>,
    document.body,
  );
}
