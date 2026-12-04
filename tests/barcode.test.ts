import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeGray, decodeProfile, encodeModules, encodeUpcE, gtinCheckDigit, upcEToA, validGtin } from '../src/nutrition/barcode.ts';

/** Deterministisches Rauschen */
function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** Barcode als Graustufenbild rendern: Modulbreite (auch krumm), Unschärfe, Rauschen, Helligkeitsverlauf, Spiegelung. */
function render(mods: number[], o: { mw?: number; w?: number; h?: number; blur?: number; noise?: number; gradient?: number; flip?: boolean; vertical?: boolean; contrast?: number; offset?: number } = {}) {
  const mw = o.mw ?? 3;
  const W = o.w ?? Math.ceil(mods.length * mw + 40 * mw);
  const H = o.h ?? 120;
  const rand = rng(42);
  const line = new Float32Array(W);
  const x0 = (W - mods.length * mw) / 2 + (o.offset ?? 0);
  const seq = o.flip ? [...mods].reverse() : mods;
  const c = o.contrast ?? 1;
  for (let x = 0; x < W; x++) {
    // Flächenanteil des Pixels, der auf Striche fällt (Anti-Aliasing)
    let dark = 0;
    for (let s = 0; s < 4; s++) {
      const u = (x + (s + 0.5) / 4 - x0) / mw;
      const k = Math.floor(u);
      if (k >= 0 && k < seq.length && seq[k]) dark += 0.25;
    }
    line[x] = 235 - dark * 205 * c;
  }
  if (o.blur) {
    const r = o.blur;
    const tmp = new Float32Array(W);
    for (let x = 0; x < W; x++) {
      let a = 0;
      let n = 0;
      for (let d = -r; d <= r; d++) {
        const xx = Math.min(W - 1, Math.max(0, x + d));
        a += line[xx];
        n++;
      }
      tmp[x] = a / n;
    }
    line.set(tmp);
  }
  const img = new Uint8ClampedArray(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const g = (o.gradient ?? 0) * (x / W - 0.5);
      img[y * W + x] = line[x] + g + ((o.noise ?? 0) * (rand() - 0.5) * 2);
    }
  if (!o.vertical) return { img, W, H };
  // um 90° drehen
  const rot = new Uint8ClampedArray(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) rot[x * H + y] = img[y * W + x];
  return { img: rot, W: H, H: W };
}

// Echte Codes plus aus Präfixen erzeugte (Prüfziffer berechnet) – deckt alle 10 Paritätsmuster ab
const CODES13 = ['4006381333931', '4008400401621', '5000112637922', '0012345678905', '9783161484100', ...'0123456789'.split('').map((d) => {
  const body = `${d}${'73015294618'.slice(0, 11)}`;
  return body + gtinCheckDigit(body);
})];

test('Prüfziffern und UPC-E-Erweiterung', () => {
  assert.equal(gtinCheckDigit('400638133393'), 1);
  assert.ok(validGtin('4006381333931'));
  assert.ok(!validGtin('4006381333932'));
  assert.equal(upcEToA(0, [1, 2, 3, 4, 5, 6]), '01234500006'); // UPC-E 01234565 ↔ UPC-A 012345000065
  assert.equal(gtinCheckDigit('01234500006'), 5);
});

test('Testcodes sind gültig', () => {
  for (const c of CODES13) assert.ok(validGtin(c), c);
});

test('EAN-13 sauber, krumme Modulbreiten und klein', () => {
  for (const c of CODES13)
    for (const mw of [1.6, 2, 2.7, 4]) {
      const { img, W, H } = render(encodeModules(c), { mw });
      assert.equal(decodeGray(img, W, H)?.code, c, `${c} @ ${mw}px`);
    }
});

test('EAN-13 mit Unschärfe, Rauschen, Licht-Verlauf, wenig Kontrast', () => {
  for (const c of CODES13) {
    const { img, W, H } = render(encodeModules(c), { mw: 3, blur: 1, noise: 22, gradient: 90, contrast: 0.55 });
    assert.equal(decodeGray(img, W, H)?.code, c, c);
  }
});

test('Kopfüber, hochkant und mit viel Rand', () => {
  const c = '4006381333931';
  let r = render(encodeModules(c), { mw: 2.5, flip: true });
  assert.equal(decodeGray(r.img, r.W, r.H)?.code, c);
  r = render(encodeModules(c), { mw: 2.5, vertical: true });
  assert.equal(decodeGray(r.img, r.W, r.H)?.code, c);
  r = render(encodeModules(c), { mw: 2, w: 1280, h: 200, offset: -200 });
  assert.equal(decodeGray(r.img, r.W, r.H)?.code, c);
});

test('EAN-8 und UPC-E', () => {
  for (const c of ['96385074', '40170725', '12345670']) {
    const { img, W, H } = render(encodeModules(c), { mw: 3, blur: 1, noise: 10 });
    assert.equal(decodeGray(img, W, H)?.code, c, c);
  }
  const e = render(encodeUpcE(0, [1, 2, 3, 4, 5, 6], 5), { mw: 3, noise: 10 });
  const r = decodeGray(e.img, e.W, e.H);
  assert.equal(r?.format, 'upc_e');
  assert.equal(r?.code, '0012345000065');
});

test('Kein Fehlalarm bei Rauschen oder Text', () => {
  const rand = rng(7);
  const W = 640;
  const H = 120;
  const img = new Uint8ClampedArray(W * H);
  for (let i = 0; i < img.length; i++) img[i] = rand() * 255;
  assert.equal(decodeGray(img, W, H), null);
  // Zebrastreifen ohne gültige Prüfziffer
  const z = new Float32Array(800).map((_, i) => (Math.floor(i / 5) % 2 ? 30 : 230));
  assert.equal(decodeProfile(z), null);
  // Falsche Prüfziffer wird verworfen
  const bad = encodeModules('4006381333931');
  bad[60] = bad[60] ? 0 : 1;
  bad[61] = bad[61] ? 0 : 1;
  const b = render(bad, { mw: 3 });
  const res = decodeGray(b.img, b.W, b.H);
  assert.ok(res == null || validGtin(res.code));
});

/** 2D-Szene: Code um `deg` gedreht in einem größeren Bild (wie ein Kamerabild), mit Rauschen. */
function scene(code: string, deg: number, mw: number, W = 960, H = 540) {
  const mods = encodeModules(code);
  const rand = rng(3);
  const img = new Uint8ClampedArray(W * H);
  const a = (deg * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const bw = mods.length * mw;
  const bh = bw * 0.55;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      // in Code-Koordinaten zurückdrehen
      const dx = x - W / 2;
      const dy = y - H / 2;
      const u = dx * cos + dy * sin + bw / 2;
      const v = -dx * sin + dy * cos + bh / 2;
      let val = 200 + 25 * Math.sin(x / 90); // unruhiger Hintergrund
      if (v >= -20 && v <= bh + 20 && u >= -12 * mw && u <= bw + 12 * mw) val = 232; // weißes Etikett
      if (v >= 0 && v <= bh && u >= 0 && u < bw && mods[Math.floor(u / mw)]) val = 35;
      img[y * W + x] = val + (rand() - 0.5) * 30;
    }
  return img;
}

test('Schräg gehalten (bis 8°) in einem Kamerabild', () => {
  for (const deg of [0, 4, -6, 8])
    for (const mw of [2, 3.2]) {
      const c = '4008400401621';
      assert.equal(decodeGray(scene(c, deg, mw), 960, 540)?.code, c, `${deg}° @ ${mw}px`);
    }
});

test('Schnell genug für Live-Scan (< 40 ms pro 960×540-Bild)', () => {
  const img = scene('4006381333931', 3, 2.5);
  const t0 = performance.now();
  for (let i = 0; i < 10; i++) decodeGray(img, 960, 540);
  const ms = (performance.now() - t0) / 10;
  assert.ok(ms < 40, `${ms.toFixed(1)} ms`);
});
