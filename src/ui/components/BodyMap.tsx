import type { MuscleGroup } from '../../data/types';
import { tierFor } from '../../ranking/tiers';

type Shape = { g: MuscleGroup; d: string };

// Vereinfachte, eigene Silhouette (Vorder- und Rückseite).
const FRONT: Shape[] = [
  { g: 'schultern', d: 'M30 44c-7 1-11 7-11 15l9 2c1-7 4-11 9-13Z' },
  { g: 'schultern', d: 'M80 44c7 1 11 7 11 15l-9 2c-1-7-4-11-9-13Z' },
  { g: 'brust', d: 'M38 47c5-2 11-2 16 0v18c-6 3-13 2-18-2-1-6 0-12 2-16Z' },
  { g: 'brust', d: 'M72 47c-5-2-11-2-16 0v18c6 3 13 2 18-2 1-6 0-12-2-16Z' },
  { g: 'bizeps', d: 'M19 62l9 2c0 8-1 15-3 21l-8-2c-1-7 0-14 2-21Z' },
  { g: 'bizeps', d: 'M91 62l-9 2c0 8 1 15 3 21l8-2c1-7 0-14-2-21Z' },
  { g: 'unterarme', d: 'M17 86l8 2c-1 9-2 17-5 24l-7-2c0-9 1-17 4-24Z' },
  { g: 'unterarme', d: 'M93 86l-8 2c1 9 2 17 5 24l7-2c0-9-1-17-4-24Z' },
  { g: 'core', d: 'M41 68c9 3 19 3 28 0l-1 30c-8 3-18 3-26 0Z' },
  { g: 'beine', d: 'M41 102c4 2 9 3 13 3l-2 46h-11c-2-16-2-33 0-49Z' },
  { g: 'beine', d: 'M69 102c-4 2-9 3-13 3l2 46h11c2-16 2-33 0-49Z' },
  { g: 'beine', d: 'M42 154h10l-1 30h-7c-2-10-3-20-2-30Z' },
  { g: 'beine', d: 'M68 154h-10l1 30h7c2-10 3-20 2-30Z' },
];
const BACK: Shape[] = [
  { g: 'schultern', d: 'M30 44c-7 1-11 7-11 15l9 2c1-7 4-11 9-13Z' },
  { g: 'schultern', d: 'M80 44c7 1 11 7 11 15l-9 2c-1-7-4-11-9-13Z' },
  { g: 'ruecken', d: 'M40 44c10-4 20-4 30 0l4 18-11 20h-16l-11-20Z' },
  { g: 'ruecken', d: 'M44 84h22l-2 16c-6 2-12 2-18 0Z' },
  { g: 'trizeps', d: 'M19 62l9 2c0 8-1 15-3 21l-8-2c-1-7 0-14 2-21Z' },
  { g: 'trizeps', d: 'M91 62l-9 2c0 8 1 15 3 21l8-2c1-7 0-14-2-21Z' },
  { g: 'unterarme', d: 'M17 86l8 2c-1 9-2 17-5 24l-7-2c0-9 1-17 4-24Z' },
  { g: 'unterarme', d: 'M93 86l-8 2c1 9 2 17 5 24l7-2c0-9-1-17-4-24Z' },
  { g: 'beine', d: 'M41 102c4 3 9 4 14 4v14c-5 1-10 0-15-2-1-5 0-11 1-16Z' },
  { g: 'beine', d: 'M69 102c-4 3-9 4-14 4v14c5 1 10 0 15-2 1-5 0-11-1-16Z' },
  { g: 'beine', d: 'M40 121c5 2 9 3 13 2l-1 28h-11c-2-10-2-20-1-30Z' },
  { g: 'beine', d: 'M70 121c-5 2-9 3-13 2l1 28h11c2-10 2-20 1-30Z' },
  { g: 'beine', d: 'M42 154h10l-1 30h-7c-2-10-3-20-2-30Z' },
  { g: 'beine', d: 'M68 154h-10l1 30h7c2-10 3-20 2-30Z' },
];

const OUTLINE = 'M55 6c7 0 11 5 11 12s-4 13-11 13-11-6-11-13 4-12 11-12Zm-12 31c8-3 16-3 24 0l13 7c9 3 13 10 13 19l-2 26-4 32-9-2 1-26-2-14-3 31 2 46-2 32h-11l-1-30-5-44-5 44-1 30h-11l-2-32 2-46-3-31-2 14 1 26-9 2-4-32-2-26c0-9 4-16 13-19Z';

export function BodyMap({ groups, onSelect }: { groups: Partial<Record<MuscleGroup, number>>; onSelect?: (g: MuscleGroup) => void }) {
  const fill = (g: MuscleGroup) => {
    const e = groups[g];
    return e == null ? 'rgba(255,248,235,0.1)' : tierFor(e).tier.color;
  };
  const fig = (shapes: Shape[], dx: number, label: string) => (
    <g transform={`translate(${dx} 0)`}>
      <path d={OUTLINE} fill="rgba(255,248,235,0.06)" stroke="rgba(234,215,168,0.28)" strokeWidth="0.8" />
      {shapes.map((s, i) => (
        <path
          key={i}
          d={s.d}
          fill={fill(s.g)}
          opacity={groups[s.g] == null ? 0.9 : 0.95}
          stroke="rgba(10,12,26,.55)"
          strokeWidth="0.8"
          style={{ cursor: onSelect ? 'pointer' : undefined, transition: 'fill .6s' }}
          onClick={() => onSelect?.(s.g)}
        />
      ))}
      <text x="55" y="198" textAnchor="middle" fontSize="9" fill="var(--faint)" fontWeight="700" letterSpacing="1">
        {label}
      </text>
    </g>
  );
  return (
    <svg viewBox="0 0 230 202" style={{ width: '100%', maxWidth: 360, margin: '0 auto' }} role="img" aria-label="Muskelkarte nach Rang">
      {fig(FRONT, 0, 'VORNE')}
      {fig(BACK, 120, 'HINTEN')}
    </svg>
  );
}
