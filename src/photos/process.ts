/**
 * Bildverarbeitung für Fortschrittsfotos (Browser/WKWebView, Canvas).
 * Zuschneiden (Standard 3:4 mittig), Drehen, Spiegeln, Helligkeit, Gesichtsbalken, Verkleinern, JPEG.
 * Das Neuzeichnen im Canvas entfernt alle EXIF-/GPS-Daten des Originals.
 */
import { cropRect, fitSize, type NormRect } from './logic';

export const FULL_MAX = 1440;
export const THUMB_MAX = 360;
export const FULL_QUALITY = 0.82;
export const THUMB_QUALITY = 0.75;

export interface ProcessOptions {
  crop?: NormRect | null;
  rotate?: 0 | 90 | 180 | 270;
  mirror?: boolean;
  /** −0.3 … 0.3 */
  brightness?: number;
  /** normalisiert auf das fertige (zugeschnittene, gedrehte) Bild */
  faceBar?: { y: number; h: number } | null;
  faceBarStyle?: 'black' | 'blur';
}

export interface ProcessedImage {
  full: Blob;
  thumb: Blob;
  width: number;
  height: number;
}

type Drawable = HTMLVideoElement | HTMLCanvasElement | HTMLImageElement | ImageBitmap;

function sizeOf(src: Drawable): { w: number; h: number } {
  if (typeof HTMLVideoElement !== 'undefined' && src instanceof HTMLVideoElement) return { w: src.videoWidth, h: src.videoHeight };
  if (typeof HTMLImageElement !== 'undefined' && src instanceof HTMLImageElement) return { w: src.naturalWidth, h: src.naturalHeight };
  return { w: (src as HTMLCanvasElement | ImageBitmap).width, h: (src as HTMLCanvasElement | ImageBitmap).height };
}

/** Blob → zeichenbares Bild, mit EXIF-Ausrichtung */
export async function decodeImage(blob: Blob): Promise<Drawable> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(blob, { imageOrientation: 'from-image' });
    } catch {
      /* ältere WebKit-Versionen: über <img> */
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

function toBlob(c: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Bild konnte nicht gespeichert werden.'))), 'image/jpeg', quality));
}

function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export async function processImage(source: Blob | HTMLVideoElement | HTMLCanvasElement | HTMLImageElement, opts: ProcessOptions = {}): Promise<ProcessedImage> {
  const src: Drawable = source instanceof Blob ? await decodeImage(source) : source;
  const { w: srcW, h: srcH } = sizeOf(src);
  if (!srcW || !srcH) throw new Error('Das Bild ist leer.');
  const rotate = opts.rotate ?? 0;
  const turned = rotate === 90 || rotate === 270;
  // Zuschnitt bezieht sich auf das gedrehte Bild – deshalb im gedrehten Raum rechnen
  const rotW = turned ? srcH : srcW;
  const rotH = turned ? srcW : srcH;
  const r = cropRect(rotW, rotH, 3 / 4, opts.crop);
  const out = fitSize(r.sw, r.sh, FULL_MAX);

  // 1) Ganzes Bild gedreht/gespiegelt auf ein Zwischen-Canvas (in Zielmaßstab, spart Speicher)
  const k = out.w / r.sw;
  const midW = Math.max(1, Math.round(rotW * k));
  const midH = Math.max(1, Math.round(rotH * k));
  const mid = canvas(midW, midH);
  const m = mid.getContext('2d')!;
  m.save();
  m.translate(midW / 2, midH / 2);
  if (opts.mirror) m.scale(-1, 1); // vor dem Drehen: spiegelt immer waagerecht im fertigen Bild
  m.rotate((rotate * Math.PI) / 180);
  const dw = turned ? midH : midW;
  const dh = turned ? midW : midH;
  m.drawImage(src as CanvasImageSource, -dw / 2, -dh / 2, dw, dh);
  m.restore();

  // 2) Zuschnitt + Helligkeit
  const full = canvas(out.w, out.h);
  const f = full.getContext('2d')!;
  const b = Math.max(-0.3, Math.min(0.3, opts.brightness ?? 0));
  if (b !== 0 && 'filter' in f) f.filter = `brightness(${(1 + b).toFixed(3)})`;
  f.drawImage(mid, Math.round(r.sx * k), Math.round(r.sy * k), out.w, out.h, 0, 0, out.w, out.h);
  f.filter = 'none';

  // 3) Gesicht verbergen
  if (opts.faceBar && opts.faceBar.h > 0) {
    const y = Math.round(Math.max(0, opts.faceBar.y) * out.h);
    const h = Math.round(Math.min(1 - Math.max(0, opts.faceBar.y), opts.faceBar.h) * out.h);
    if (opts.faceBarStyle === 'blur') {
      // Verpixeln statt Weichzeichnen: zuverlässig unkenntlich, auch wo ctx.filter fehlt
      const cells = 12;
      const tiny = canvas(cells, Math.max(1, Math.round((cells * h) / out.w)));
      tiny.getContext('2d')!.drawImage(full, 0, y, out.w, h, 0, 0, tiny.width, tiny.height);
      f.imageSmoothingEnabled = false;
      f.drawImage(tiny, 0, 0, tiny.width, tiny.height, 0, y, out.w, h);
      f.imageSmoothingEnabled = true;
    } else {
      f.fillStyle = '#000';
      f.fillRect(0, y, out.w, h);
    }
  }

  // 4) Vorschau
  const ts = fitSize(out.w, out.h, THUMB_MAX);
  const thumb = canvas(ts.w, ts.h);
  const t = thumb.getContext('2d')!;
  t.imageSmoothingQuality = 'high';
  t.drawImage(full, 0, 0, ts.w, ts.h);

  if (typeof ImageBitmap !== 'undefined' && src instanceof ImageBitmap) src.close();
  const [fullBlob, thumbBlob] = await Promise.all([toBlob(full, FULL_QUALITY), toBlob(thumb, THUMB_QUALITY)]);
  return { full: fullBlob, thumb: thumbBlob, width: out.w, height: out.h };
}

/** Nur Vorschaubild aus einem fertigen JPEG (z. B. beim Import) */
export async function makeThumb(full: Blob): Promise<Blob> {
  const src = await decodeImage(full);
  const { w, h } = sizeOf(src);
  const ts = fitSize(w, h, THUMB_MAX);
  const c = canvas(ts.w, ts.h);
  c.getContext('2d')!.drawImage(src as CanvasImageSource, 0, 0, ts.w, ts.h);
  if (typeof ImageBitmap !== 'undefined' && src instanceof ImageBitmap) src.close();
  return toBlob(c, THUMB_QUALITY);
}
