import { useId, type KeyboardEvent } from 'react';
import { MUSCLE_GROUPS, type MuscleGroup } from '../../data/types';
import { TIERS, tierFor } from '../../ranking/tiers';

/**
 * Muskelkarte: Der Körper besteht vollständig aus Segmenten (keine Silhouette darunter).
 * Jede Seite ist einmal als linke Hälfte (x ≤ 60) definiert und wird an x = 60 gespiegelt.
 * Benachbarte Segmente teilen exakt dieselben Kantenpunkte; die Fugen entstehen über eine dunkle Kontur.
 */
type Part = { g: MuscleGroup | null; d: string };

const HAND = 'M21.5 118 L30 118 C30.5 123 30 128 28 132 C26 134 22 134 21 131 C20 127 20.5 122 21.5 118 Z';
const FOREARM = 'M23.5 90 L35 90 C34 100 32 110 30 118 L21.5 118 C20.5 108 21.5 98 23.5 90 Z';
const UPPER_ARM = 'M25 64 C30 61 34 58 38 55 C39 58 39.5 61 39.5 64 C39 73 37 82 35 90 L23.5 90 C22.5 81 23 72 25 64 Z';
const DELT = 'M44 41 C35 40 28 45 26 54 L25 64 C30 61 34 58 38 55 L44 47 Z';
const KNEE = 'M43 156 L55.5 156 L55 165 L44 165 Z';
const LOWER_LEG = 'M44 165 L55 165 C56 178 55 191 53 203 L46.5 203 C43.5 191 42.5 178 44 165 Z';
const FOOT = 'M46.5 203 L53 203 L55 210 C51 213 44 213 42 210 Z';

const FRONT: Part[] = [
  { g: null, d: 'M53 28 L60 29 L60 44 L44 44 L44 41 C48 40 51 38 53 35 Z' },
  { g: 'schultern', d: DELT },
  { g: 'brust', d: 'M60 44 L44 44 L44 47 L38 55 C37 61 38 66 42 69 C48 71 55 70 60 68 Z' },
  { g: 'core', d: 'M60 68 C55 70 48 71 42 69 C42 80 43 92 45 104 L60 106 Z' },
  { g: 'bizeps', d: UPPER_ARM },
  { g: 'unterarme', d: FOREARM },
  { g: null, d: HAND },
  { g: 'beine', d: 'M45 104 L60 106 L59.5 118 C58.5 132 57 146 55.5 156 L43 156 C40.5 140 40.5 124 42 112 Z' },
  { g: null, d: KNEE },
  { g: 'beine', d: LOWER_LEG },
  { g: null, d: FOOT },
];

const BACK: Part[] = [
  { g: null, d: 'M53 28 L60 29 L60 32 L53 33 Z' },
  { g: 'ruecken', d: 'M53 33 L60 32 L60 62 L50 52 L44 44 L44 41 C48 40 51 38 53 35 Z' },
  { g: 'schultern', d: DELT },
  { g: 'ruecken', d: 'M44 44 L50 52 L60 62 L60 92 C54 93 48 95 44.5 98 C43 88 42 78 41 68 C40 63 39 59 38 55 L44 47 Z' },
  { g: 'ruecken', d: 'M44.5 98 C48 95 54 93 60 92 L60 106 L45 104 Z' },
  { g: 'trizeps', d: UPPER_ARM },
  { g: 'unterarme', d: FOREARM },
  { g: null, d: HAND },
  { g: 'beine', d: 'M45 104 L60 106 L60 121 C54 125 46 124 42 115 L42 112 Z' },
  { g: 'beine', d: 'M42 115 C46 124 54 125 60 121 L59.5 124 C58.5 136 57 147 55.5 156 L43 156 C40.5 142 40.5 128 42 115 Z' },
  { g: null, d: KNEE },
  { g: 'beine', d: LOWER_LEG },
  { g: null, d: FOOT },
];

const MIRROR = 'translate(120 0) scale(-1 1)';
const NEUTRAL = 'rgba(var(--fg-rgb),0.055)';
const UNTRAINED = 'rgba(var(--fg-rgb),0.12)';
const SEAM = 'rgba(9,11,26,0.9)';

export function BodyMap({ groups, onSelect }: { groups: Partial<Record<MuscleGroup, number>>; onSelect?: (g: MuscleGroup) => void }) {
  const uid = useId().replace(/:/g, '');
  const present = TIERS.filter((t) => Object.values(groups).some((e) => e != null && tierFor(e).tier.id === t.id));
  const anyUntrained = MUSCLE_GROUPS.some((g) => groups[g.id] == null);
  const label = (g: MuscleGroup) => {
    const e = groups[g];
    const name = MUSCLE_GROUPS.find((x) => x.id === g)!.label;
    return e == null ? `${name} – noch nicht bewertet` : `${name} – ${tierFor(e).label}, ${e} Elo`;
  };
  const key = (g: MuscleGroup) => (ev: KeyboardEvent) => {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      onSelect?.(g);
    }
  };

  const figure = (parts: Part[], dx: number, caption: string) => {
    const byGroup = new Map<MuscleGroup, Part[]>();
    for (const p of parts) if (p.g) byGroup.set(p.g, [...(byGroup.get(p.g) ?? []), p]);
    // Farben über style, damit CSS-Variablen der Designs greifen
    const both = (p: Part, props: { fill: string; stroke?: string; strokeWidth?: number; strokeLinejoin?: string; style?: object }, k: string) => {
      const { fill, stroke, style, ...rest } = props;
      const st = { fill, stroke, ...(style ?? {}) };
      return [<path key={k + 'l'} d={p.d} {...rest} style={st} />, <path key={k + 'r'} d={p.d} transform={MIRROR} {...rest} style={st} />];
    };
    return (
      <g transform={`translate(${dx} 0)`}>
        {/* Kopf und neutrale Teile */}
        <ellipse cx="60" cy="16.5" rx="10.5" ry="12.5" style={{ fill: NEUTRAL, stroke: SEAM }} strokeWidth="1.1" />
        {parts.filter((p) => !p.g).flatMap((p, i) => both(p, { fill: NEUTRAL, stroke: SEAM, strokeWidth: 1.1, strokeLinejoin: 'round' }, 'n' + i))}
        {/* Leuchten unter trainierten Gruppen */}
        <g filter={`url(#glow${uid})`} opacity="0.75" aria-hidden="true">
          {[...byGroup.entries()].filter(([g]) => groups[g] != null).flatMap(([g, ps]) => ps.flatMap((p, i) => both(p, { fill: tierFor(groups[g]!).tier.color }, 'gl' + g + i)))}
        </g>
        {[...byGroup.entries()].map(([g, ps]) => {
          const e = groups[g];
          const fill = e == null ? UNTRAINED : `url(#t${uid}${tierFor(e).tier.id})`;
          return (
            <g
              key={g}
              role={onSelect ? 'button' : undefined}
              tabIndex={onSelect ? 0 : undefined}
              aria-label={label(g)}
              onClick={() => onSelect?.(g)}
              onKeyDown={key(g)}
              style={{ cursor: onSelect ? 'pointer' : undefined, outline: 'none' }}
            >
              {ps.flatMap((p, i) => both(p, { fill, stroke: SEAM, strokeWidth: 1.1, strokeLinejoin: 'round', style: { transition: 'fill .6s' } }, g + i))}
            </g>
          );
        })}
        <text x="60" y="228" textAnchor="middle" fontSize="10" fontStyle="italic" fontFamily="ui-serif, 'New York', Georgia, serif" style={{ fill: 'rgba(var(--acc-rgb),.6)' }}>
          {caption}
        </text>
      </g>
    );
  };

  return (
    <div>
      <svg viewBox="-4 0 264 234" style={{ width: '100%', maxWidth: 380, margin: '0 auto', display: 'block', overflow: 'visible' }} role="group" aria-label="Muskelkarte nach Rang">
        <defs>
          <filter id={`glow${uid}`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3.2" />
          </filter>
          {TIERS.map((t) => (
            <linearGradient key={t.id} id={`t${uid}${t.id}`} x1="0" y1="0" x2="0.35" y2="1">
              <stop offset="0" stopColor={t.glow} />
              <stop offset="0.55" stopColor={t.color} />
              <stop offset="1" stopColor={t.color} stopOpacity="0.85" />
            </linearGradient>
          ))}
        </defs>
        {figure(FRONT, 0, 'Vorne')}
        {figure(BACK, 136, 'Hinten')}
      </svg>
      <div className="row wrap mt" style={{ justifyContent: 'center', gap: 6 }}>
        {present.map((t) => (
          <span key={t.id} className="chip" style={{ gap: 6 }}>
            <i style={{ width: 9, height: 9, borderRadius: 3, background: t.color, display: 'inline-block' }} />
            {t.name}
          </span>
        ))}
        {anyUntrained && (
          <span className="chip" style={{ gap: 6 }}>
            <i style={{ width: 9, height: 9, borderRadius: 3, background: UNTRAINED, border: '1px solid rgba(var(--acc-rgb),.3)', display: 'inline-block' }} />
            Nicht bewertet
          </span>
        )}
      </div>
    </div>
  );
}
