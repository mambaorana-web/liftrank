/**
 * Serien-Flamme, die sich mit der Länge der Serie verwandelt – Form, Farbe, Bewegung und Effekte.
 *
 *  Stufe  Name         Tage   Wochen  Look
 *  0      Erloschen    0      0       graue Glut, Rauchfäden
 *  1      Funke        1+     1+      kleine orange Flamme, sanftes Flackern
 *  2      Glut         3+     2+      größer, zwei Seitenzungen, erste Funken
 *  3      Blauglut     7+     4+      blau-weißer Kern, orange Hülle, steigende Funken, stärkeres Leuchten
 *  4      Plasma       14+    8+      violett-magenta, cyan Kern, kreisende Glutteilchen, Hitzeflimmern
 *  5      Sonnenfeuer  30+    16+     goldenes Inferno mit rotierender Strahlenkorona
 *  6      Phönix       100+   52+     Flammenflügel, die schlagen, Prisma-Farbspiel, pulsierende Aura
 */
import { useId, type CSSProperties } from 'react';

import { flameStage, THRESHOLDS, type FlameUnit } from '../../rewards/flame';
export { flameStage, type FlameUnit, type FlameStage } from '../../rewards/flame';

const OUTER = 'M50 4 C58 22 77 34 81 58 C85 82 72 108 50 112 C28 108 15 84 19 62 C22 46 34 40 36 25 C42 33 44 40 46 45 C48 30 46 16 50 4 Z';
const MID = 'M50 30 C56 44 68 55 68 73 C68 91 60 104 50 106 C40 104 32 92 32 77 C32 63 42 57 44 47 C47 53 48 57 49 59 C50 49 49 40 50 30 Z';
const CORE = 'M50 60 C55 69 60 76 60 87 C60 98 55 104 50 104 C45 104 40 98 40 89 C40 79 46 73 50 60 Z';
const TONGUE_L = 'M31 78 C21 66 20 50 27 38 C29 52 35 58 40 66 Z';
const TONGUE_R = 'M69 78 C79 66 80 50 73 38 C71 52 65 58 60 66 Z';
// Gefiederter Flügel mit drei Spitzen (linke Seite; rechts gespiegelt)
const WING_L = 'M47 94 C34 88 16 86 -2 72 C7 72 13 70 18 67 C5 63 -4 53 -9 40 C4 46 15 50 22 52 C13 44 8 33 8 20 C19 30 28 39 35 49 C33 38 35 28 41 19 C44 38 46 60 49 82 Z';

/** deterministische Pseudo-Zufallszahlen für Funken (gleiches Bild bei jedem Rendern) */
const pr = (i: number, s: number) => {
  const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

export function Flame({ value, unit = 'days', size = 64, stage: forced, still }: { value: number; unit?: FlameUnit; size?: number; stage?: number; still?: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const st = forced != null ? { ...flameStage(THRESHOLDS[unit][forced] ?? 0, unit) } : flameStage(value, unit);
  const i = st.index;
  const [c1, c2, c3] = st.colors;
  const sparks = i >= 2 ? [0, 0, 6, 9, 12, 14, 18][i] : 0;
  const style = { width: size, height: size * 1.2, ['--spd' as string]: `${[2.6, 1.8, 1.5, 1.25, 1.05, 0.95, 0.9][i]}s` } as CSSProperties;
  return (
    <span className={`flame fl-s${i}${still ? ' fl-still' : ''}`} style={style} role="img" aria-label={`Serien-Flamme: ${st.name}`}>
      <svg viewBox="-10 -14 120 140" width={size} height={size * 1.2} aria-hidden="true" overflow="visible">
        <defs>
          <radialGradient id={`g${uid}`} cx="50%" cy="62%" r="50%">
            <stop offset="0%" stopColor={st.glow.replace(/[\d.]+\)$/, '1)')} stopOpacity={i ? 0.85 : 0.3} />
            <stop offset="100%" stopColor={st.glow.replace(/[\d.]+\)$/, '0)')} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`o${uid}`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor={c1} />
            <stop offset="70%" stopColor={c2} />
            <stop offset="100%" stopColor={c2} stopOpacity="0.55" />
          </linearGradient>
          <linearGradient id={`m${uid}`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor={c2} />
            <stop offset="100%" stopColor={c3} />
          </linearGradient>
          <linearGradient id={`w${uid}`} x1="1" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor={c1} />
            <stop offset="55%" stopColor={c2} />
            <stop offset="100%" stopColor={c3} />
          </linearGradient>
          <radialGradient id={`c${uid}`} cx="50%" cy="75%" r="60%">
            <stop offset="0%" stopColor="#fff" />
            <stop offset="100%" stopColor={c3} />
          </radialGradient>
          <filter id={`b${uid}`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation={i >= 4 ? 3.2 : 2.2} />
          </filter>
        </defs>

        {/* Aura / Glühen */}
        <ellipse className="fl-glow" cx="50" cy="74" rx={30 + i * 6} ry={34 + i * 6} fill={`url(#g${uid})`} />
        {i >= 6 && [0, 1].map((k) => <circle key={k} className="fl-aura" style={{ ['--d' as string]: `${k * 1.2}s` }} cx="50" cy="72" r="40" fill="none" stroke={c2} strokeWidth="1.5" />)}

        {/* Sonnenkorona */}
        {i >= 5 && (
          <g className="fl-corona" opacity={i >= 6 ? 0.45 : 1}>
            {Array.from({ length: 18 }, (_, k) => {
              const a = (k / 18) * Math.PI * 2;
              const r1 = 46;
              const r2 = k % 2 ? 54 : 60;
              return <line key={k} x1={50 + Math.cos(a) * r1} y1={70 + Math.sin(a) * r1} x2={50 + Math.cos(a) * r2} y2={70 + Math.sin(a) * r2} stroke={c2} strokeWidth={k % 2 ? 1.2 : 2} strokeLinecap="round" opacity="0.7" />;
            })}
          </g>
        )}

        {/* Phönix-Flügel */}
        {i >= 6 && (
          <g className="fl-prism">
            <path className="fl-wing fl-wing-l" d={WING_L} fill={`url(#w${uid})`} />
            <g transform="translate(100 0) scale(-1 1)">
              <path className="fl-wing fl-wing-r" d={WING_L} fill={`url(#w${uid})`} />
            </g>
          </g>
        )}

        {/* Flammenkörper – Größe über eine äußere Gruppe, damit die CSS-Animation (transform) sie nicht überschreibt */}
        <g transform={i === 0 ? 'translate(20 48) scale(0.6)' : i === 1 ? 'translate(9 22) scale(0.82)' : undefined}>
          <g className={i >= 6 ? 'fl-prism' : undefined}>
            {i >= 2 && <path className="fl-tongue fl-tl" d={TONGUE_L} fill={`url(#o${uid})`} />}
            {i >= 2 && <path className="fl-tongue fl-tr" d={TONGUE_R} fill={`url(#o${uid})`} />}
            <path className="fl-outer" d={OUTER} fill={i === 0 ? c1 : `url(#o${uid})`} opacity={i === 0 ? 0.55 : 1} />
            {i >= 1 && <path className="fl-mid" d={MID} fill={`url(#m${uid})`} />}
            {i >= 1 && <path className="fl-core" d={CORE} fill={`url(#c${uid})`} filter={i >= 3 ? undefined : `url(#b${uid})`} />}
            {i >= 3 && <path className="fl-core fl-hot" d={CORE} fill="#fff" opacity="0.7" filter={`url(#b${uid})`} />}
          </g>
        </g>

        {/* kreisende Glutteilchen */}
        {i >= 4 && (
          <g className="fl-orbit">
            {[0, 1, 2, 3].map((k) => (
              <circle key={k} cx={50 + Math.cos((k / 4) * Math.PI * 2) * 38} cy={70 + Math.sin((k / 4) * Math.PI * 2) * 16} r={k % 2 ? 1.6 : 2.4} fill={c3} />
            ))}
          </g>
        )}

        {/* Funken */}
        {Array.from({ length: sparks }, (_, k) => (
          <circle
            key={k}
            className="fl-spark"
            cx={36 + pr(k, 1) * 28}
            cy={78 + pr(k, 2) * 14}
            r={0.9 + pr(k, 3) * (i >= 4 ? 1.8 : 1.2)}
            fill={k % 3 ? c3 : c2}
            style={{ ['--x' as string]: `${(pr(k, 4) - 0.5) * 34}px`, ['--d' as string]: `${pr(k, 5) * 2.4}s`, ['--t' as string]: `${1.3 + pr(k, 6) * 1.4}s`, ['--h' as string]: `${-50 - pr(k, 7) * 40 - i * 4}px` }}
          />
        ))}

        {/* Rauch bei erloschener Flamme */}
        {i === 0 &&
          [0, 1, 2].map((k) => (
            <circle key={k} className="fl-smoke" cx={48 + k * 3} cy="80" r="5" fill="#9aa0b4" style={{ ['--d' as string]: `${k * 1.1}s` }} />
          ))}
      </svg>
    </span>
  );
}

/** Flamme mit Zahl und Stufenname daneben/darunter. */
export function FlameBadge({ value, unit = 'days', size = 40, label }: { value: number; unit?: FlameUnit; size?: number; label?: string }) {
  const st = flameStage(value, unit);
  return (
    <span className="flame-badge" data-stage={st.index}>
      <Flame value={value} unit={unit} size={size} />
      <span className="fb-text">
        <b className="num">{value}</b>
        <span className="tiny muted">{label ?? st.name}</span>
      </span>
    </span>
  );
}
