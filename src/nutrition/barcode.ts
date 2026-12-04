/**
 * Eigener Barcode-Leser für EAN-13, EAN-8, UPC-A und UPC-E – reines TypeScript, ohne Browser-API.
 * Grund: Safari (und jeder iOS-Browser mit WebKit) kennt `BarcodeDetector` nicht. Dieser Leser läuft überall,
 * auch in der späteren App-Store-Version (WKWebView).
 *
 * Verfahren je Abtastzeile:
 *  1. Helligkeitsprofil leicht glätten, adaptive Schwelle (gleitender Mittelwert) → robust gegen Licht-Verläufe
 *  2. Kanten mit Subpixel-Genauigkeit (lineare Interpolation an der Schwelle) → auch kleine Module lesbar
 *  3. Breitenfolge (Striche/Lücken) gegen die Muster vergleichen, Quiet-Zone und Wächter prüfen
 *  4. Prüfziffer kontrollieren; beide Leserichtungen (Code kopfüber)
 */

// Breiten (Module) je Ziffer als Lücke-Strich-Lücke-Strich für L-Codes; R-Codes haben dieselben Breiten (Strich zuerst),
// G-Codes die umgekehrte Reihenfolge.
const L_WIDTHS: number[][] = [
  [3, 2, 1, 1],
  [2, 2, 2, 1],
  [2, 1, 2, 2],
  [1, 4, 1, 1],
  [1, 1, 3, 2],
  [1, 2, 3, 1],
  [1, 1, 1, 4],
  [1, 3, 1, 2],
  [1, 2, 1, 3],
  [3, 1, 1, 2],
];
const G_WIDTHS = L_WIDTHS.map((w) => [...w].reverse());
/** Parität der linken 6 Ziffern bei EAN-13 → führende Ziffer (L = ungerade, G = gerade). */
const EAN13_FIRST = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
/** UPC-E, Nummernsystem 0: Parität (E = gerade/G, O = ungerade/L) je Prüfziffer. Nummernsystem 1 = invertiert. */
const UPCE_NS0 = ['EEEOOO', 'EEOEOO', 'EEOOEO', 'EEOOOE', 'EOEEOO', 'EOOEEO', 'EOOOEE', 'EOEOEO', 'EOEOOE', 'EOOEOE'];

export type BarcodeFormat = 'ean_13' | 'ean_8' | 'upc_e';
export interface BarcodeResult {
  /** immer als GTIN (EAN-13 bzw. EAN-8) – UPC-A/UPC-E werden zu 13 Stellen erweitert */
  code: string;
  format: BarcodeFormat;
}

// ---------------------------------------------------------------- Prüfziffern
export function gtinCheckDigit(body: string): number {
  // Gewichte 3/1 von rechts
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    const d = body.charCodeAt(body.length - 1 - i) - 48;
    sum += i % 2 === 0 ? d * 3 : d;
  }
  return (10 - (sum % 10)) % 10;
}
export function validGtin(code: string): boolean {
  return /^\d{8}$|^\d{12,14}$/.test(code) && gtinCheckDigit(code.slice(0, -1)) === Number(code[code.length - 1]);
}

/** UPC-E (Nummernsystem + 6 Ziffern) → UPC-A ohne Prüfziffer (11 Stellen). */
export function upcEToA(ns: number, d: number[]): string {
  const [d1, d2, d3, d4, d5, d6] = d;
  let mfr: string;
  let prod: string;
  if (d6 <= 2) {
    mfr = `${d1}${d2}${d6}00`;
    prod = `00${d3}${d4}${d5}`;
  } else if (d6 === 3) {
    mfr = `${d1}${d2}${d3}00`;
    prod = `000${d4}${d5}`;
  } else if (d6 === 4) {
    mfr = `${d1}${d2}${d3}${d4}0`;
    prod = `0000${d5}`;
  } else {
    mfr = `${d1}${d2}${d3}${d4}${d5}`;
    prod = `0000${d6}`;
  }
  return `${ns}${mfr}${prod}`;
}

// ---------------------------------------------------------------- Muster-Vergleich
/** Abweichung von 4 gemessenen Breiten zu einem Muster (Summe auf 7 Module normiert). */
function variance(c: number[], off: number, p: number[]): number {
  const total = c[off] + c[off + 1] + c[off + 2] + c[off + 3];
  const k = 7 / total;
  let v = 0;
  for (let i = 0; i < 4; i++) v += Math.abs(c[off + i] * k - p[i]);
  return v;
}
const MAX_DIGIT_VAR = 1.7;

/** Beste Ziffer für 4 Breiten; `set` = 'L' | 'G' | 'LG' (beide prüfen). */
function digitAt(c: number[], off: number, set: 'L' | 'G' | 'LG'): { d: number; parity: 'L' | 'G'; v: number } | null {
  let best: { d: number; parity: 'L' | 'G'; v: number } | null = null;
  for (let d = 0; d < 10; d++) {
    if (set !== 'G') {
      const v = variance(c, off, L_WIDTHS[d]);
      if (!best || v < best.v) best = { d, parity: 'L', v };
    }
    if (set !== 'L') {
      const v = variance(c, off, G_WIDTHS[d]);
      if (!best || v < best.v) best = { d, parity: 'G', v };
    }
  }
  return best && best.v <= MAX_DIGIT_VAR ? best : null;
}

/** Wächter (n Elemente à 1 Modul) prüfen. */
function guardOk(c: number[], off: number, n: number, m: number): boolean {
  for (let i = 0; i < n; i++) {
    const r = c[off + i] / m;
    if (r < 0.45 || r > 1.9) return false;
  }
  return true;
}

/**
 * Dekodiert ab Lauf `i` (muss ein Strich sein). `runs` beginnt mit einer Lücke (Index 0 = hell), d. h. ungerade Indizes sind Striche.
 */
function tryAt(runs: number[], i: number): BarcodeResult | null {
  const quietBefore = i > 0 ? runs[i - 1] : 0;
  // --- EAN-13 / UPC-A: 3 + 24 + 5 + 24 + 3 = 59 Läufe, 95 Module
  if (i + 59 <= runs.length) {
    let w = 0;
    for (let k = 0; k < 59; k++) w += runs[i + k];
    const m = w / 95;
    const quietAfter = runs[i + 59] ?? 0;
    if (quietBefore >= 3 * m && quietAfter >= 3 * m && guardOk(runs, i, 3, m) && guardOk(runs, i + 27, 5, m) && guardOk(runs, i + 56, 3, m)) {
      const digits: number[] = [];
      let parity = '';
      let ok = true;
      for (let k = 0; k < 6 && ok; k++) {
        const r = digitAt(runs, i + 3 + k * 4, 'LG');
        if (!r) ok = false;
        else {
          digits.push(r.d);
          parity += r.parity;
        }
      }
      for (let k = 0; k < 6 && ok; k++) {
        const r = digitAt(runs, i + 32 + k * 4, 'L'); // R-Code hat L-Breiten
        if (!r) ok = false;
        else digits.push(r.d);
      }
      if (ok) {
        const first = EAN13_FIRST.indexOf(parity);
        if (first >= 0) {
          const code = `${first}${digits.join('')}`;
          if (validGtin(code)) return { code, format: 'ean_13' };
        }
      }
    }
  }
  // --- EAN-8: 3 + 16 + 5 + 16 + 3 = 43 Läufe, 67 Module
  if (i + 43 <= runs.length) {
    let w = 0;
    for (let k = 0; k < 43; k++) w += runs[i + k];
    const m = w / 67;
    const quietAfter = runs[i + 43] ?? 0;
    if (quietBefore >= 3 * m && quietAfter >= 3 * m && guardOk(runs, i, 3, m) && guardOk(runs, i + 19, 5, m) && guardOk(runs, i + 40, 3, m)) {
      const digits: number[] = [];
      let ok = true;
      for (let k = 0; k < 4 && ok; k++) {
        const r = digitAt(runs, i + 3 + k * 4, 'L');
        if (!r) ok = false;
        else digits.push(r.d);
      }
      for (let k = 0; k < 4 && ok; k++) {
        const r = digitAt(runs, i + 24 + k * 4, 'L');
        if (!r) ok = false;
        else digits.push(r.d);
      }
      const code = digits.join('');
      if (ok && validGtin(code)) return { code, format: 'ean_8' };
    }
  }
  // --- UPC-E: 3 + 24 + 6 = 33 Läufe, 51 Module
  if (i + 33 <= runs.length) {
    let w = 0;
    for (let k = 0; k < 33; k++) w += runs[i + k];
    const m = w / 51;
    const quietAfter = runs[i + 33] ?? 0;
    if (quietBefore >= 3 * m && quietAfter >= 3 * m && guardOk(runs, i, 3, m) && guardOk(runs, i + 27, 6, m)) {
      const digits: number[] = [];
      let parity = '';
      let ok = true;
      for (let k = 0; k < 6 && ok; k++) {
        const r = digitAt(runs, i + 3 + k * 4, 'LG');
        if (!r) ok = false;
        else {
          digits.push(r.d);
          parity += r.parity === 'L' ? 'O' : 'E';
        }
      }
      if (ok) {
        const inv = parity.replace(/[EO]/g, (x) => (x === 'E' ? 'O' : 'E'));
        for (const ns of [0, 1]) {
          const check = UPCE_NS0.indexOf(ns === 0 ? parity : inv);
          if (check < 0) continue;
          const a = upcEToA(ns, digits);
          if (gtinCheckDigit(a) === check) return { code: `0${a}${check}`, format: 'upc_e' };
        }
      }
    }
  }
  return null;
}

// ---------------------------------------------------------------- Zeile → Läufe
function slidingExtreme(s: Float32Array, win: number, better: (a: number, b: number) => boolean): Float32Array {
  const n = s.length;
  const out = new Float32Array(n);
  const q = new Int32Array(n);
  let h = 0;
  let t = 0;
  // Fenster [i - win, i + win]
  let next = 0;
  for (let i = 0; i < n; i++) {
    const right = Math.min(n - 1, i + win);
    while (next <= right) {
      while (t > h && better(s[next], s[q[t - 1]])) t--;
      q[t++] = next++;
    }
    while (q[h] < i - win) h++;
    out[i] = s[q[h]];
  }
  return out;
}

/**
 * Helligkeitsprofil (0–255) → Lauflängen. Ergebnis beginnt immer mit einem hellen Lauf.
 * Kanten werden an der adaptiven Schwelle subpixelgenau interpoliert.
 */
export function runsFromProfile(p: ArrayLike<number>): number[] {
  const n = p.length;
  if (n < 30) return [];
  // leichte Glättung (3er-Fenster) gegen Sensorrauschen
  const s = new Float32Array(n);
  for (let i = 0; i < n; i++) s[i] = (p[Math.max(0, i - 1)] + 2 * p[i] + p[Math.min(n - 1, i + 1)]) / 4;
  // adaptive Schwelle: gleitender Mittelwert über ~1/8 der Zeile, gemischt mit dem Mittel aus lokalem Min/Max
  const win = Math.max(8, Math.round(n / 8));
  const pre = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + s[i];
  const thr = new Float32Array(n);
  let gMin = 255;
  let gMax = 0;
  for (let i = 0; i < n; i++) {
    if (s[i] < gMin) gMin = s[i];
    if (s[i] > gMax) gMax = s[i];
  }
  if (gMax - gMin < 24) return []; // kein Kontrast
  // Schwelle = Mitte aus lokalem Minimum und Maximum (unabhängig vom Strich-Anteil, auch neben der hellen Ruhezone).
  // Gleitendes Min/Max per monotoner Warteschlange in O(n).
  const lo = slidingExtreme(s, win, (x, y) => x <= y);
  const hi = slidingExtreme(s, win, (x, y) => x >= y);
  for (let i = 0; i < n; i++) {
    const mean = (pre[Math.min(n, i + win + 1)] - pre[Math.max(0, i - win)]) / (Math.min(n, i + win + 1) - Math.max(0, i - win));
    // Bei sehr flachem Bereich (keine Striche) auf den Mittelwert zurückfallen
    thr[i] = hi[i] - lo[i] > (gMax - gMin) * 0.25 ? (lo[i] + hi[i]) / 2 : mean;
  }
  const minContrast = (gMax - gMin) * 0.12;
  const edges: number[] = [0];
  let dark = s[0] < thr[0] - minContrast;
  // Ergebnis soll mit hell beginnen
  const startsDark = dark;
  // Hysterese entscheidet, OB ein Wechsel stattfindet; die Kante liegt am letzten echten Schwellen-Durchgang davor
  let lastCross = 0;
  for (let i = 1; i < n; i++) {
    const a = s[i - 1] - thr[i - 1];
    const b = s[i] - thr[i];
    if ((a < 0) !== (b < 0)) lastCross = i - 1 + (a - b !== 0 ? Math.min(1, Math.max(0, a / (a - b))) : 0.5);
    const isDark = dark ? s[i] < thr[i] + minContrast * 0.25 : s[i] < thr[i] - minContrast * 0.25;
    if (isDark !== dark) {
      edges.push(lastCross > edges[edges.length - 1] ? lastCross : i - 0.5);
      dark = isDark;
    }
  }
  edges.push(n - 1);
  const runs: number[] = [];
  for (let k = 1; k < edges.length; k++) runs.push(Math.max(0.01, edges[k] - edges[k - 1]));
  if (startsDark) runs.unshift(0);
  return runs;
}

/** Läufe einer Zeile in beiden Richtungen durchsuchen. */
export function decodeRuns(runs: number[]): BarcodeResult | null {
  for (const r of [runs, runs.length % 2 === 0 ? [0, ...[...runs].reverse()] : [...runs].reverse()]) {
    // r beginnt mit hell → Striche auf ungeraden Indizes
    for (let i = 1; i < r.length - 30; i += 2) {
      const res = tryAt(r, i);
      if (res) return res;
    }
  }
  return null;
}

export function decodeProfile(p: ArrayLike<number>): BarcodeResult | null {
  return decodeRuns(runsFromProfile(p));
}

/**
 * Graustufenbild (Helligkeit 0–255, Zeilen hintereinander) durchsuchen: viele Zeilen um die Mitte und – für hochkant
 * gehaltene Codes – ebenso viele Spalten. Gibt das häufigste gültige Ergebnis zurück.
 */
export function decodeGray(gray: ArrayLike<number>, width: number, height: number, lines = 24): BarcodeResult | null {
  const votes = new Map<string, { r: BarcodeResult; n: number }>();
  const vote = (r: BarcodeResult | null) => {
    if (!r) return;
    const v = votes.get(r.code);
    if (v) v.n++;
    else votes.set(r.code, { r, n: 1 });
  };
  const row = new Float32Array(width);
  for (let k = 0; k < lines; k++) {
    // von der Mitte nach außen, bis 40 % Abstand
    const f = 0.5 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * (0.8 / lines);
    const y = Math.min(height - 1, Math.max(0, Math.round(f * height)));
    for (let x = 0; x < width; x++) row[x] = gray[y * width + x];
    vote(decodeProfile(row));
  }
  const col = new Float32Array(height);
  for (let k = 0; k < lines; k++) {
    const f = 0.5 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * (0.8 / lines);
    const x = Math.min(width - 1, Math.max(0, Math.round(f * width)));
    for (let y = 0; y < height; y++) col[y] = gray[y * width + x];
    vote(decodeProfile(col));
  }
  let best: { r: BarcodeResult; n: number } | null = null;
  for (const v of votes.values()) if (!best || v.n > best.n) best = v;
  return best?.r ?? null;
}

/** RGBA-Pixel (Canvas ImageData) → Helligkeit. */
export function toGray(rgba: ArrayLike<number>, width: number, height: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height);
  for (let i = 0, j = 0; i < out.length; i++, j += 4) out[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
  return out;
}

// ---------------------------------------------------------------- Kodieren (für Tests und Vorschau)
/** Module (1 = Strich) eines EAN-13/EAN-8/UPC-E-Codes. */
export function encodeModules(code: string): number[] {
  const bitsFromWidths = (w: number[], startBar: boolean) => {
    const out: number[] = [];
    let bar = startBar;
    for (const x of w) {
      for (let i = 0; i < x; i++) out.push(bar ? 1 : 0);
      bar = !bar;
    }
    return out;
  };
  const d = code.split('').map(Number);
  if (code.length === 13) {
    const par = EAN13_FIRST[d[0]];
    const m = [1, 0, 1];
    for (let k = 0; k < 6; k++) m.push(...bitsFromWidths(par[k] === 'L' ? L_WIDTHS[d[k + 1]] : G_WIDTHS[d[k + 1]], false));
    m.push(0, 1, 0, 1, 0);
    for (let k = 0; k < 6; k++) m.push(...bitsFromWidths(L_WIDTHS[d[k + 7]], true));
    m.push(1, 0, 1);
    return m;
  }
  if (code.length === 8) {
    const m = [1, 0, 1];
    for (let k = 0; k < 4; k++) m.push(...bitsFromWidths(L_WIDTHS[d[k]], false));
    m.push(0, 1, 0, 1, 0);
    for (let k = 4; k < 8; k++) m.push(...bitsFromWidths(L_WIDTHS[d[k]], true));
    m.push(1, 0, 1);
    return m;
  }
  throw new Error('Unbekannte Länge');
}

/** UPC-E-Module aus Nummernsystem, 6 Ziffern und Prüfziffer. */
export function encodeUpcE(ns: number, digits: number[], check: number): number[] {
  const par = UPCE_NS0[check];
  const m = [1, 0, 1];
  for (let k = 0; k < 6; k++) {
    let p = par[k];
    if (ns === 1) p = p === 'E' ? 'O' : 'E';
    const w = p === 'O' ? L_WIDTHS[digits[k]] : G_WIDTHS[digits[k]];
    let bar = false;
    for (const x of w) {
      for (let i = 0; i < x; i++) m.push(bar ? 1 : 0);
      bar = !bar;
    }
  }
  m.push(0, 1, 0, 1, 0, 1);
  return m;
}
