/** Stufen der Serien-Flamme (Logik ohne UI, siehe ui/components/Flame.tsx). */
export type FlameUnit = 'days' | 'weeks';

export interface FlameStage {
  index: number;
  name: string;
  /** Außen, Mitte, Kern */
  colors: [string, string, string];
  glow: string;
  min: number;
  /** nächste Stufe ab … (null = höchste) */
  next: number | null;
}

const NAMES = ['Erloschen', 'Funke', 'Glut', 'Blauglut', 'Plasma', 'Sonnenfeuer', 'Phönix'];
const COLORS: [string, string, string][] = [
  ['#4b5064', '#7d8296', '#b9bdcc'],
  ['#ff5a14', '#ff9b2f', '#ffe08a'],
  ['#e1261a', '#ff6d1c', '#ffd35e'],
  ['#ff6a1a', '#3fb0ff', '#effcff'],
  ['#6d1fff', '#ff38d4', '#c4f7ff'],
  ['#ff7a00', '#ffcc2e', '#fffbe8'],
  ['#ff2d55', '#ffae00', '#ffffff'],
];
const GLOW = ['rgba(140,150,180,.14)', 'rgba(255,120,40,.38)', 'rgba(255,80,30,.48)', 'rgba(70,170,255,.55)', 'rgba(190,70,255,.6)', 'rgba(255,200,60,.65)', 'rgba(255,110,80,.72)'];
export const THRESHOLDS: Record<FlameUnit, number[]> = { days: [0, 1, 3, 7, 14, 30, 100], weeks: [0, 1, 2, 4, 8, 16, 52] };

export function flameStage(value: number, unit: FlameUnit = 'days'): FlameStage {
  const th = THRESHOLDS[unit];
  let i = 0;
  for (let k = 0; k < th.length; k++) if (value >= th[k]) i = k;
  return { index: i, name: NAMES[i], colors: COLORS[i], glow: GLOW[i], min: th[i], next: th[i + 1] ?? null };
}

