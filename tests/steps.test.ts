import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StepDetector, stepStats, stepStreak } from '../src/steps/pedometer.ts';

function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296 - 0.5) * 2;
}
/** Simuliertes Gehen: Schrittfrequenz f (Hz), Amplitude a (m/s²), Handy schräg (Schwerkraft auf mehrere Achsen), Rauschen. */
function walk(det: StepDetector, seconds: number, f: number, a: number, hz = 60, noise = 0.35, t0 = 0) {
  const r = rng(11);
  let n = 0;
  for (let i = 0; i < seconds * hz; i++) {
    const t = t0 + i / hz;
    // typische Schrittkurve: scharfer Aufprall + Oberschwingung, leicht schwankender Takt
    const ph = 2 * Math.PI * f * t + 0.3 * Math.sin(0.4 * t);
    const v = a * (Math.max(0, Math.sin(ph)) ** 2 * 1.6 - 0.5) + 0.3 * a * Math.sin(2 * ph);
    n += det.push(t, 0.3 * v + r() * noise, 9.81 * 0.6 + 0.6 * v + r() * noise, 9.81 * 0.8 + 0.7 * v + r() * noise);
  }
  return n;
}

test('Gehen 60 s bei 1,8 Schritten/s → ~108 Schritte', () => {
  const d = new StepDetector();
  const n = walk(d, 60, 1.8, 2.5);
  assert.ok(Math.abs(n - 108) <= 5, `${n}`);
});

test('Langsames und schnelles Gehen, verschiedene Abtastraten', () => {
  for (const [f, a, hz] of [[1.3, 1.6, 30], [2.4, 4, 100], [1.8, 2.5, 20]] as const) {
    const d = new StepDetector();
    const n = walk(d, 40, f, a, hz);
    const exp = 40 * f;
    assert.ok(Math.abs(n - exp) / exp < 0.07, `f=${f} hz=${hz}: ${n} statt ~${exp}`);
  }
});

test('Ruhe, Rauschen, einzelne Stöße und Schütteln zählen nicht', () => {
  const d = new StepDetector();
  const r = rng(5);
  let n = 0;
  for (let i = 0; i < 60 * 60; i++) n += d.push(i / 60, r() * 0.3, 9.81 + r() * 0.3, r() * 0.3); // Handy liegt
  assert.equal(n, 0, 'Rauschen');
  // drei einzelne Stöße im Abstand von 5 s
  for (const s of [70, 75, 80]) for (let i = 0; i < 30; i++) n += d.push(s + i / 60, 0, 9.81 + (i < 6 ? 6 : 0), 0);
  assert.equal(n, 0, 'Stöße');
  // Schütteln mit 6 Hz
  n += walk(d, 3, 6, 8, 60, 0.3, 100);
  assert.ok(n <= 2, `Schütteln: ${n}`);
});

test('Nach einer Pause wird erst wieder im Takt gezählt', () => {
  const d = new StepDetector();
  const a = walk(d, 20, 1.8, 2.5, 60, 0.35, 0);
  for (let i = 0; i < 300; i++) d.push(20 + i / 60, 0, 9.81, 0); // 5 s stehen
  const b = walk(d, 20, 1.8, 2.5, 60, 0.35, 25);
  assert.ok(Math.abs(a - 36) <= 3 && Math.abs(b - 36) <= 3, `${a}, ${b}`);
});

test('Strecke, kcal und Serie', () => {
  const s = stepStats(10000, 180, 72);
  assert.ok(s.km > 7 && s.km < 8, `${s.km}`);
  assert.ok(s.kcal > 250 && s.kcal < 290, `${s.kcal}`);
  const shift = (d: string, n: number) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const days = { '2026-12-01': { steps: 9000 }, '2026-12-02': { steps: 10500 }, '2026-12-03': { steps: 12000 }, '2026-12-04': { steps: 3000 } };
  assert.equal(stepStreak(days, 10000, '2026-12-04', shift), 2); // heute läuft noch
  assert.equal(stepStreak({ ...days, '2026-12-04': { steps: 10000 } }, 10000, '2026-12-04', shift), 3);
  assert.equal(stepStreak(days, 10000, '2026-12-06', shift), 0);
});

import { flameStage } from '../src/rewards/flame.ts';

test('Flammenstufen: Tage und Wochen', () => {
  const names = [0, 1, 2, 3, 6, 7, 13, 14, 29, 30, 99, 100, 365].map((d) => flameStage(d).name);
  assert.deepEqual(names, ['Erloschen', 'Funke', 'Funke', 'Glut', 'Glut', 'Blauglut', 'Blauglut', 'Plasma', 'Plasma', 'Sonnenfeuer', 'Sonnenfeuer', 'Phönix', 'Phönix']);
  assert.equal(flameStage(4, 'weeks').name, 'Blauglut');
  assert.equal(flameStage(52, 'weeks').name, 'Phönix');
  assert.equal(flameStage(7).next, 14);
  assert.equal(flameStage(100).next, null);
});
