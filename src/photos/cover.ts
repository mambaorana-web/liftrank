/**
 * „Verbergen“ für Fortschrittsfotos (seit 2.7.1, ersetzt den festen Gesichtsbalken).
 * Der Nutzer legt selbst fest, was verdeckt wird: frei verschieb- und skalierbare Formen
 * (Oval, abgerundeter Balken) und Pinselstriche (mit Radierer). Füllung: Weich, Verpixelt,
 * Milchglas oder Nachtblau – mit weicher Kante statt hartem Quader.
 *
 * Alle Koordinaten sind auf das fertige (zugeschnittene, gedrehte) Bild normalisiert (0…1).
 * Pinselradius und Kantenweichheit sind relativ zur Bildbreite – Vorschau und Speichern sehen
 * deshalb gleich aus, egal in welcher Auflösung gerechnet wird.
 */

export type CoverStyle = 'blur' | 'pixel' | 'frost' | 'night';
export type CoverKind = 'oval' | 'bar';

export interface CoverShape {
  id: string;
  kind: CoverKind;
  cx: number;
  cy: number;
  w: number;
  h: number;
}

export interface CoverStroke {
  /** Radius relativ zur Bildbreite */
  r: number;
  /** x0, y0, x1, y1, … normalisiert */
  pts: number[];
  erase?: boolean;
}

export interface Cover {
  style: CoverStyle;
  shapes: CoverShape[];
  strokes: CoverStroke[];
}

export const COVER_STYLES: { id: CoverStyle; label: string }[] = [
  { id: 'blur', label: 'Weich' },
  { id: 'pixel', label: 'Verpixelt' },
  { id: 'frost', label: 'Milchglas' },
  { id: 'night', label: 'Nachtblau' },
];

export const SHAPE_MIN = 0.06;
export const SHAPE_MAX = 1.2;
export const BRUSH_MIN = 0.02;
export const BRUSH_MAX = 0.12;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function emptyCover(style: CoverStyle = 'blur'): Cover {
  return { style, shapes: [], strokes: [] };
}

let seq = 0;
/** Neue Form, leicht versetzt zu schon vorhandenen, damit sie nicht genau übereinander liegt */
export function newShape(kind: CoverKind, existing = 0): CoverShape {
  const off = (existing % 5) * 0.05;
  const id = `cv${Date.now().toString(36)}${(seq++).toString(36)}`;
  // Oval: hochkant wie ein Gesicht (im 3:4-Bild ≈ 1,0 : 1,2). Balken: schmale Pille über den Augen.
  return kind === 'oval'
    ? { id, kind, cx: 0.5 + off, cy: 0.22 + off, w: 0.36, h: 0.3 }
    : { id, kind, cx: 0.5 + off, cy: 0.18 + off, w: 0.62, h: 0.1 };
}

export function clampShape(s: CoverShape): CoverShape {
  return { ...s, cx: clamp(s.cx, 0, 1), cy: clamp(s.cy, 0, 1), w: clamp(s.w, SHAPE_MIN, SHAPE_MAX), h: clamp(s.h, SHAPE_MIN, SHAPE_MAX) };
}

/** Größe über den Eck-Anfasser: die Form wächst symmetrisch um ihre Mitte bis zum Finger */
export function resizeTo(s: CoverShape, px: number, py: number): CoverShape {
  return clampShape({ ...s, w: 2 * Math.abs(px - s.cx), h: 2 * Math.abs(py - s.cy) });
}

/** Punkt an einen Strich anhängen – nur wenn er weit genug vom letzten entfernt ist (spart Daten) */
export function extendStroke(st: CoverStroke, x: number, y: number, hOverW = 4 / 3): CoverStroke {
  const n = st.pts.length;
  if (n >= 2) {
    // Abstand in „Breiten-Einheiten“: y-Strecke mit dem Seitenverhältnis (Höhe/Breite) umrechnen
    const dx = x - st.pts[n - 2];
    const dy = (y - st.pts[n - 1]) * hOverW;
    if (Math.hypot(dx, dy) < st.r * 0.25) return st;
  }
  return { ...st, pts: [...st.pts, clamp(x, -0.2, 1.2), clamp(y, -0.2, 1.2)] };
}

/** Verdeckt die Auswahl überhaupt etwas? (nur Radierer-Striche zählen nicht) */
export function hasCover(c: Cover | null | undefined): c is Cover {
  return !!c && (c.shapes.length > 0 || c.strokes.some((s) => !s.erase && s.pts.length >= 2));
}

// ------------------------------------------------------------------ Zeichnen (Canvas)

function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

function shapePath(ctx: CanvasRenderingContext2D, s: CoverShape, w: number, h: number, dx: number) {
  const cx = s.cx * w + dx;
  const cy = s.cy * h;
  const rw = (s.w * w) / 2;
  const rh = (s.h * h) / 2;
  ctx.beginPath();
  if (s.kind === 'oval') {
    ctx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
    return;
  }
  // Balken als Pille: Ecken-Radius = halbe kurze Seite (eigene Umsetzung, roundRect fehlt in älterem WebKit)
  const r = Math.min(rw, rh);
  const x0 = cx - rw;
  const y0 = cy - rh;
  const x1 = cx + rw;
  const y1 = cy + rh;
  ctx.moveTo(x0 + r, y0);
  ctx.arcTo(x1, y0, x1, y1, r);
  ctx.arcTo(x1, y1, x0, y1, r);
  ctx.arcTo(x0, y1, x0, y0, r);
  ctx.arcTo(x0, y0, x1, y0, r);
  ctx.closePath();
}

function strokeDraw(ctx: CanvasRenderingContext2D, st: CoverStroke, w: number, h: number, dx: number) {
  const p = st.pts;
  if (p.length < 2) return;
  const r = st.r * w;
  if (p.length === 2) {
    ctx.beginPath();
    ctx.arc(p[0] * w + dx, p[1] * h, r, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.lineWidth = r * 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(p[0] * w + dx, p[1] * h);
  for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i] * w + dx, p[i + 1] * h);
  ctx.stroke();
}

/**
 * Maske (Alpha) zeichnen: Formen + Pinsel, Radierer schneidet heraus. Weiche Kante über den
 * Schatten-Trick: Form außerhalb des Canvas zeichnen, nur ihr weichgezeichneter Schatten landet im Bild.
 * Funktioniert auch dort, wo ctx.filter fehlt (älteres iOS).
 */
export function drawCoverMask(ctx: CanvasRenderingContext2D, w: number, h: number, cover: Cover) {
  const feather = Math.max(1, w * 0.012);
  const off = w * 4 + 200;
  ctx.save();
  ctx.shadowColor = '#000';
  ctx.shadowBlur = feather;
  ctx.shadowOffsetX = off;
  ctx.fillStyle = '#000';
  ctx.strokeStyle = '#000';
  for (const s of cover.shapes) {
    shapePath(ctx, s, w, h, -off);
    ctx.fill();
  }
  for (const st of cover.strokes) {
    ctx.globalCompositeOperation = st.erase ? 'destination-out' : 'source-over';
    strokeDraw(ctx, st, w, h, -off);
  }
  ctx.restore();
}

let filterOk: boolean | null = null;
function supportsFilter(): boolean {
  if (filterOk !== null) return filterOk;
  try {
    const c = canvas(1, 1).getContext('2d')!;
    c.filter = 'blur(2px)';
    filterOk = c.filter === 'blur(2px)';
  } catch {
    filterOk = false;
  }
  return filterOk;
}

/** Stark weichgezeichnete Kopie (ctx.filter, sonst über Verkleinern/Vergrößern) */
function blurred(base: HTMLCanvasElement, amount: number): HTMLCanvasElement {
  const { width: w, height: h } = base;
  const out = canvas(w, h);
  const o = out.getContext('2d')!;
  o.drawImage(base, 0, 0); // Untergrund, damit die Bildränder nicht durchsichtig auslaufen
  if (supportsFilter()) {
    o.filter = `blur(${Math.max(2, w * amount).toFixed(1)}px)`;
    o.drawImage(base, 0, 0);
    o.filter = 'none';
    return out;
  }
  // Fallback: in Stufen verkleinern und wieder vergrößern → weicher Verlauf statt Kacheln
  const k = Math.max(4, Math.round(1 / amount));
  const tiny = canvas(w / k, h / k);
  const t = tiny.getContext('2d')!;
  t.imageSmoothingQuality = 'high';
  t.drawImage(base, 0, 0, tiny.width, tiny.height);
  const midC = canvas(w / 4, h / 4);
  const m = midC.getContext('2d')!;
  m.imageSmoothingQuality = 'high';
  m.drawImage(tiny, 0, 0, midC.width, midC.height);
  o.imageSmoothingQuality = 'high';
  o.drawImage(midC, 0, 0, w, h);
  return out;
}

function pixelated(base: HTMLCanvasElement): HTMLCanvasElement {
  const { width: w, height: h } = base;
  const cell = Math.max(5, Math.round(w / 18));
  const tiny = canvas(Math.ceil(w / cell), Math.ceil(h / cell));
  const t = tiny.getContext('2d')!;
  t.imageSmoothingQuality = 'high';
  t.drawImage(base, 0, 0, tiny.width, tiny.height);
  const out = canvas(w, h);
  const o = out.getContext('2d')!;
  o.imageSmoothingEnabled = false;
  o.drawImage(tiny, 0, 0, tiny.width * cell, tiny.height * cell);
  o.imageSmoothingEnabled = true;
  // feine Fugen zwischen den Kacheln – wirkt wie Mosaik statt wie ein Fehler
  o.fillStyle = 'rgba(0,0,0,0.10)';
  const line = Math.max(1, Math.round(cell * 0.06));
  for (let x = cell; x < w; x += cell) o.fillRect(x - line / 2, 0, line, h);
  for (let y = cell; y < h; y += cell) o.fillRect(0, y - line / 2, w, line);
  return out;
}

let grainTile: HTMLCanvasElement | null = null;
function grain(ctx: CanvasRenderingContext2D, w: number, h: number, alpha: number) {
  if (!grainTile) {
    grainTile = canvas(96, 96);
    const g = grainTile.getContext('2d')!;
    const img = g.createImageData(96, 96);
    let s = 1234567;
    for (let i = 0; i < img.data.length; i += 4) {
      s = (s * 1103515245 + 12345) & 0x7fffffff; // fester Zufall: Vorschau und Speichern gleich
      const v = (s >> 16) & 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }
  const p = ctx.createPattern(grainTile, 'repeat');
  if (!p) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = p;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function effectLayer(base: HTMLCanvasElement, style: CoverStyle): HTMLCanvasElement {
  const { width: w, height: h } = base;
  if (style === 'pixel') return pixelated(base);
  if (style === 'blur') {
    const out = blurred(base, 0.04);
    const o = out.getContext('2d')!;
    o.fillStyle = 'rgba(14,19,38,0.12)';
    o.fillRect(0, 0, w, h);
    return out;
  }
  if (style === 'frost') {
    const out = blurred(base, 0.05);
    const o = out.getContext('2d')!;
    const g = o.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, 'rgba(245,238,223,0.36)');
    g.addColorStop(1, 'rgba(234,215,168,0.22)');
    o.fillStyle = g;
    o.fillRect(0, 0, w, h);
    grain(o, w, h, 0.18);
    return out;
  }
  // Nachtblau: Mitternachtsblau → Pflaume mit leichtem Gold-Schimmer (App-Look „Monaco bei Nacht“)
  const out = canvas(w, h);
  const o = out.getContext('2d')!;
  const g = o.createLinearGradient(0, 0, w * 0.6, h);
  g.addColorStop(0, '#0E1326');
  g.addColorStop(1, '#2B1631');
  o.fillStyle = g;
  o.fillRect(0, 0, w, h);
  const glow = o.createRadialGradient(w * 0.3, h * 0.1, 0, w * 0.3, h * 0.1, w * 0.9);
  glow.addColorStop(0, 'rgba(234,215,168,0.20)');
  glow.addColorStop(1, 'rgba(234,215,168,0)');
  o.fillStyle = glow;
  o.fillRect(0, 0, w, h);
  grain(o, w, h, 0.12);
  return out;
}

/** Fertige Verdeckungs-Ebene (gleich groß wie base), oder null, wenn nichts verdeckt wird */
export function renderCover(base: HTMLCanvasElement, cover: Cover): HTMLCanvasElement | null {
  if (!hasCover(cover)) return null;
  const { width: w, height: h } = base;
  const layer = effectLayer(base, cover.style);
  const mask = canvas(w, h);
  drawCoverMask(mask.getContext('2d')!, w, h, cover);
  const l = layer.getContext('2d')!;
  l.save();
  l.globalCompositeOperation = 'destination-in';
  l.drawImage(mask, 0, 0);
  l.restore();
  if (cover.style === 'night' && cover.shapes.length) {
    // feine Gold-Haarlinie um die Formen
    l.save();
    l.strokeStyle = 'rgba(234,215,168,0.55)';
    l.lineWidth = Math.max(1, w * 0.0025);
    for (const s of cover.shapes) {
      shapePath(l, s, w, h, 0);
      l.stroke();
    }
    l.restore();
  }
  return layer;
}

/** Verdeckung direkt ins Bild zeichnen */
export function applyCover(target: HTMLCanvasElement, cover: Cover | null | undefined) {
  if (!hasCover(cover)) return;
  const layer = renderCover(target, cover);
  if (layer) target.getContext('2d')!.drawImage(layer, 0, 0);
}
