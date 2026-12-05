import test from 'node:test';
import assert from 'node:assert/strict';
import { clampShape, emptyCover, extendStroke, hasCover, newShape, resizeTo, SHAPE_MAX, SHAPE_MIN } from '../src/photos/cover.ts';

test('Verbergen: neue Formen – Oval hochkant, Balken flach, versetzt und mit eigener ID', () => {
  const a = newShape('oval');
  const b = newShape('oval', 1);
  assert.notEqual(a.id, b.id);
  assert.ok(b.cx > a.cx && b.cy > a.cy, 'zweite Form liegt nicht genau auf der ersten');
  assert.ok(a.h * 4 > a.w * 3, 'Oval ist im 3:4-Bild höher als breit');
  const bar = newShape('bar');
  assert.ok(bar.w > bar.h * 3);
});

test('Verbergen: Größe über den Eck-Anfasser wächst um die Mitte und bleibt in Grenzen', () => {
  const s = { ...newShape('oval'), cx: 0.5, cy: 0.5 };
  const r = resizeTo(s, 0.7, 0.8);
  assert.ok(Math.abs(r.w - 0.4) < 1e-9 && Math.abs(r.h - 0.6) < 1e-9);
  assert.equal(r.cx, 0.5);
  assert.equal(resizeTo(s, 0.5, 0.5).w, SHAPE_MIN);
  assert.equal(resizeTo(s, 5, 5).h, SHAPE_MAX);
  const c = clampShape({ ...s, cx: -1, cy: 3 });
  assert.equal(c.cx, 0);
  assert.equal(c.cy, 1);
});

test('Verbergen: Pinselstrich speichert nur Punkte mit genug Abstand', () => {
  let st = { r: 0.04, pts: [0.5, 0.5] };
  st = extendStroke(st, 0.501, 0.5);
  assert.equal(st.pts.length, 2, 'winzige Bewegung wird ignoriert');
  st = extendStroke(st, 0.55, 0.5);
  assert.deepEqual(st.pts, [0.5, 0.5, 0.55, 0.5]);
  // senkrecht: y-Strecke wird mit Höhe/Breite umgerechnet → 0.008 in y ≈ 0.0107 Breite ≥ 0.01
  assert.equal(extendStroke(st, 0.55, 0.508).pts.length, 6);
});

test('Verbergen: nur Radierer verdeckt nichts', () => {
  assert.equal(hasCover(emptyCover()), false);
  assert.equal(hasCover(null), false);
  assert.equal(hasCover({ style: 'blur', shapes: [], strokes: [{ r: 0.05, pts: [0.1, 0.1], erase: true }] }), false);
  assert.equal(hasCover({ style: 'night', shapes: [], strokes: [{ r: 0.05, pts: [0.1, 0.1] }] }), true);
  assert.equal(hasCover({ style: 'pixel', shapes: [newShape('bar')], strokes: [] }), true);
});
