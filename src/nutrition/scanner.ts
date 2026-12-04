/**
 * Kamera-Scanner: nutzt den eingebauten `BarcodeDetector`, wo es ihn gibt (Chrome auf Android/Windows/macOS),
 * sonst den eigenen Leser aus barcode.ts (Safari, alle iPhone-Browser, App-Store-Version).
 */
import { decodeGray, toGray, validGtin, type BarcodeResult } from './barcode';

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string; format: string }[]> };

export function cameraSupported(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && (typeof isSecureContext === 'undefined' || isSecureContext);
}

async function nativeDetector(): Promise<Detector | null> {
  const BD = (globalThis as unknown as { BarcodeDetector?: { new (o: object): Detector; getSupportedFormats?: () => Promise<string[]> } }).BarcodeDetector;
  if (!BD) return null;
  try {
    const formats = (await BD.getSupportedFormats?.()) ?? [];
    if (formats.length && !formats.includes('ean_13')) return null;
    return new BD({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
  } catch {
    return null;
  }
}

const normalizeCode = (raw: string) => {
  const c = raw.replace(/\D/g, '');
  return c.length === 12 ? '0' + c : c; // UPC-A → EAN-13
};

export interface ScannerHandle {
  stop: () => void;
  /** Taschenlampe (nur wo die Kamera es anbietet, z. B. Android) */
  torch: ((on: boolean) => Promise<void>) | null;
  engine: 'nativ' | 'eigen';
}

/**
 * Startet die Rückkamera im <video>-Element und meldet den ersten sicher erkannten Code.
 * Eigener Leser: derselbe Code muss in zwei Bildern erkannt werden (Schutz vor Fehllesungen).
 */
export async function startScanner(video: HTMLVideoElement, onCode: (r: BarcodeResult) => void, onError: (msg: string) => void): Promise<ScannerHandle | null> {
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
  } catch (e) {
    const name = (e as DOMException)?.name;
    onError(name === 'NotAllowedError' ? 'Kamera-Zugriff wurde abgelehnt. Erlaube ihn in den Einstellungen (iPhone: Einstellungen › Safari › Kamera) oder mach ein Foto.' : 'Kamera nicht verfügbar. Mach stattdessen ein Foto vom Barcode oder tippe die Nummer ein.');
    return null;
  }
  video.setAttribute('playsinline', 'true');
  video.muted = true;
  video.srcObject = stream;
  try {
    await video.play();
  } catch {
    /* iOS spielt nach Nutzer-Geste trotzdem ab */
  }
  const track = stream.getVideoTracks()[0];
  // Dauer-Autofokus, wo möglich
  try {
    await track.applyConstraints({ advanced: [{ focusMode: 'continuous' } as unknown as MediaTrackConstraintSet] });
  } catch {
    /* egal */
  }
  const caps = (track.getCapabilities?.() ?? {}) as { torch?: boolean };
  const torch = caps.torch ? async (on: boolean) => track.applyConstraints({ advanced: [{ torch: on } as unknown as MediaTrackConstraintSet] }) : null;

  const det = await nativeDetector();
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  let stopped = false;
  let last: string | null = null;
  let timer = 0;

  const done = (r: BarcodeResult) => {
    stopped = true;
    stop();
    onCode(r);
  };
  const tick = async () => {
    if (stopped) return;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (vw && vh) {
      try {
        if (det) {
          const found = await det.detect(video);
          const hit = found.map((f) => normalizeCode(f.rawValue)).find((c) => validGtin(c));
          if (hit) return done({ code: hit, format: hit.length === 8 ? 'ean_8' : 'ean_13' });
        } else {
          // Mittleren Bereich (wo der Rahmen ist) in max. 960 px Breite lesen
          const cw = Math.round(vw * 0.9);
          const ch = Math.round(vh * 0.6);
          const scale = Math.min(1, 960 / cw);
          canvas.width = Math.round(cw * scale);
          canvas.height = Math.round(ch * scale);
          ctx.drawImage(video, (vw - cw) / 2, (vh - ch) / 2, cw, ch, 0, 0, canvas.width, canvas.height);
          const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const r = decodeGray(toGray(data.data, canvas.width, canvas.height), canvas.width, canvas.height, 28);
          if (r) {
            if (r.code === last) return done(r);
            last = r.code;
          }
        }
      } catch {
        /* einzelnes Bild fehlgeschlagen – weiter */
      }
    }
    timer = window.setTimeout(tick, det ? 150 : 90);
  };
  const stop = () => {
    stopped = true;
    clearTimeout(timer);
    stream.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
  };
  tick();
  return { stop, torch, engine: det ? 'nativ' : 'eigen' };
}

/** Barcode aus einem Foto lesen (Fallback ohne Live-Kamera). Probiert mehrere Größen. */
export async function decodeImageFile(file: Blob): Promise<BarcodeResult | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const det = await nativeDetector();
    if (det) {
      const found = await det.detect(img).catch(() => []);
      const hit = found.map((f) => normalizeCode(f.rawValue)).find((c) => validGtin(c));
      if (hit) return { code: hit, format: hit.length === 8 ? 'ean_8' : 'ean_13' };
    }
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    for (const target of [1400, 1000, 700, 2000]) {
      const scale = Math.min(1, target / Math.max(img.naturalWidth, img.naturalHeight));
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const d = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const r = decodeGray(toGray(d.data, canvas.width, canvas.height), canvas.width, canvas.height, 48);
      if (r) return r;
    }
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}
