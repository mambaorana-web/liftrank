import { useId } from 'react';
import { tierFor, type TierInfo } from '../../ranking/tiers';

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function shade(hex: string, f: number): string {
  const c = (v: number) => Math.min(255, Math.max(0, Math.round(v * f)));
  const [r, g, b] = rgb(hex);
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}
function mix(hex: string, w: number): string {
  const c = (v: number) => Math.round(v + (255 - v) * w);
  const [r, g, b] = rgb(hex);
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}
export function tierRgba(hex: string, a: number): string {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

function hexPath(cx: number, cy: number, r: number): string {
  const p = Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    return `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  });
  return `M${p.join(' L')}Z`;
}

/** Feder/Blatt: spitz zulaufend von der Wurzel zur Spitze */
function leaf(x: number, y: number, angDeg: number, len: number, w: number, bend = 0.18): string {
  const a = (angDeg * Math.PI) / 180;
  const tx = x + len * Math.cos(a);
  const ty = y + len * Math.sin(a);
  const mx = x + len * 0.45 * Math.cos(a);
  const my = y + len * 0.45 * Math.sin(a);
  const px = -Math.sin(a);
  const py = Math.cos(a);
  const bx = px * len * bend;
  const by = py * len * bend;
  return `M${x.toFixed(1)} ${y.toFixed(1)} Q${(mx + px * w + bx).toFixed(1)} ${(my + py * w + by).toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)} Q${(mx - px * w * 0.55 + bx).toFixed(1)} ${(my - py * w * 0.55 + by).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}Z`;
}

const CX = 60;
const CY = 60;

/** Flügel einer Seite (s = -1 links, 1 rechts): breite, geschichtete Federn mit Kiel, Spitzen nach oben gebogen */
function wing(s: 1 | -1, n: number, span: number, R: number): { d: string; kiel: string }[] {
  const out: { d: string; kiel: string }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const t = n === 1 ? 0 : i / (n - 1);
    const ang = -42 + t * 74; // oben-außen … unten-außen
    const angle = s === 1 ? ang : 180 - ang;
    const len = span * (1 - t * 0.42);
    const rx = CX + s * (R * 0.72);
    const ry = CY - R * 0.42 + t * R * 0.9;
    const a = (angle * Math.PI) / 180;
    out.push({
      d: leaf(rx, ry, angle, len, 10.5 - t * 3.5, s * -0.22),
      kiel: `M${rx.toFixed(1)} ${ry.toFixed(1)} Q${(rx + len * 0.45 * Math.cos(a) - Math.sin(a) * len * 0.22 * -s).toFixed(1)} ${(ry + len * 0.45 * Math.sin(a) + Math.cos(a) * len * 0.22 * -s).toFixed(1)} ${(rx + len * 0.82 * Math.cos(a) - Math.sin(a) * len * 0.1 * -s).toFixed(1)} ${(ry + len * 0.82 * Math.sin(a) + Math.cos(a) * len * 0.1 * -s).toFixed(1)}`,
    });
  }
  return out;
}

/** Lorbeerkranz um die untere Hälfte: Blätter folgen dem Bogen nach oben und kippen leicht nach außen */
function laurel(n: number, R: number): { leaves: string[]; stem: string } {
  const leaves: string[] = [];
  const rr = R + 7;
  for (const s of [-1, 1] as const) {
    for (let i = 0; i < n; i++) {
      const th = ((100 + i * (78 / Math.max(1, n - 1))) * Math.PI) / 180; // 100° … 178° (links), gespiegelt für rechts
      const x = CX + s * -rr * Math.cos(th);
      const y = CY + 2 + rr * Math.sin(th);
      const tx = s * Math.sin(th); // Tangente nach oben
      const ty = Math.cos(th);
      const rx = s * -Math.cos(th); // radial nach außen
      const ry = Math.sin(th);
      const dir = (Math.atan2(ty * 0.85 + ry * 0.4, tx * 0.85 + rx * 0.4) * 180) / Math.PI;
      leaves.push(leaf(x, y, dir, 14 - i * 0.8, 5.2, s * 0.06));
    }
  }
  const p = (s: number, deg: number) => `${(CX + s * -rr * Math.cos((deg * Math.PI) / 180)).toFixed(1)} ${(CY + 2 + rr * Math.sin((deg * Math.PI) / 180)).toFixed(1)}`;
  const stem = `M${p(-1, 178)} A${rr} ${rr} 0 0 0 ${p(-1, 92)} M${p(1, 178)} A${rr} ${rr} 0 0 1 ${p(1, 92)}`;
  return { leaves, stem };
}

/** Kristallsplitter hinter dem Abzeichen (Diamant aufwärts) */
function shards(n: number, len: number): string[] {
  return Array.from({ length: n }, (_, i) => {
    const ang = -90 + (i - (n - 1) / 2) * (110 / (n - 1));
    const a = (ang * Math.PI) / 180;
    const l = len * (i % 2 ? 0.78 : 1);
    const tx = CX + l * Math.cos(a);
    const ty = CY + l * Math.sin(a);
    const px = -Math.sin(a) * 5;
    const py = Math.cos(a) * 5;
    return `M${CX + px} ${CY + py} L${tx.toFixed(1)} ${ty.toFixed(1)} L${CX - px} ${CY - py}Z`;
  });
}

function rays(n: number, inner: number, outer: number): string {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const w = (Math.PI / n) * 0.35;
    const p = (r: number, d: number) => `${(CX + r * Math.cos(a + d)).toFixed(1)} ${(CY + r * Math.sin(a + d)).toFixed(1)}`;
    return `M${p(inner, -w)} L${p(outer, 0)} L${p(inner, w)}Z`;
  }).join(' ');
}

/** Ausstattung je Stufe: wächst von schlichtem Eisen bis zur geflügelten Legende */
const ORNATE: Record<string, { wings: number; span: number; laurel: number; blades: boolean; crown: number; gem: boolean; shards: number; horns: boolean; rays: boolean; rivets: boolean }> = {
  eisen: { wings: 0, span: 0, laurel: 0, blades: false, crown: 0, gem: false, shards: 0, horns: false, rays: false, rivets: true },
  bronze: { wings: 0, span: 0, laurel: 5, blades: false, crown: 0, gem: false, shards: 0, horns: false, rays: false, rivets: true },
  silber: { wings: 0, span: 0, laurel: 5, blades: true, crown: 0, gem: false, shards: 0, horns: false, rays: false, rivets: false },
  gold: { wings: 4, span: 30, laurel: 0, blades: false, crown: 3, gem: false, shards: 0, horns: false, rays: false, rivets: false },
  platin: { wings: 4, span: 34, laurel: 0, blades: false, crown: 3, gem: true, shards: 0, horns: false, rays: false, rivets: false },
  diamant: { wings: 5, span: 34, laurel: 0, blades: false, crown: 0, gem: true, shards: 7, horns: false, rays: false, rivets: false },
  meister: { wings: 5, span: 38, laurel: 0, blades: false, crown: 5, gem: true, shards: 0, horns: true, rays: false, rivets: false },
  legende: { wings: 6, span: 42, laurel: 0, blades: false, crown: 5, gem: true, shards: 9, horns: false, rays: true, rivets: false },
};

/**
 * Eigenes Rang-Abzeichen (eigene Gestaltung, keine fremden Grafiken).
 * Kern: geschliffenes Metall-Sechseck mit gravierten Rangwinkeln (1–3 = Unterstufe III–I).
 * Ab 56 px kommt das Stufen-Ornament dazu: Nieten (Eisen) → Lorbeer → Klingen → Flügel, Krone, Edelstein, Kristalle, Hörner, Strahlenkranz.
 * `animated`: Lichtreflex, Flügelschlag, Strahlen, funkelnder Stein (respektiert „Bewegung reduzieren“).
 */
export function RankBadge({ elo, info, size = 44, glow = false, unranked = false, halo = false, animated = false, ornate }: { elo?: number; info?: TierInfo; size?: number; glow?: boolean; unranked?: boolean; halo?: boolean; animated?: boolean; ornate?: boolean }) {
  const id = useId().replace(/:/g, '');
  if (unranked || (elo == null && !info)) {
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" aria-label="Noch kein Rang">
        <path d={hexPath(50, 50, 46)} style={{ fill: 'rgba(var(--fg-rgb),.03)', stroke: 'rgba(var(--acc-rgb),.25)' }} strokeWidth="3" strokeDasharray="6 6" />
        <text x="50" y="61" textAnchor="middle" fontSize="30" fontFamily="ui-serif, Georgia, serif" style={{ fill: 'rgba(var(--acc-rgb),.45)' }}>?</text>
      </svg>
    );
  }
  const t = info ?? tierFor(elo!);
  const c = t.tier.color;
  const gl = t.tier.glow;
  const fancy = ornate ?? size >= 56;
  const o = ORNATE[t.tier.id] ?? ORNATE.eisen;
  // kompakt: Sechseck füllt die Fläche; mit Ornament: kleiner, damit Flügel/Kranz Platz haben
  const R = fancy ? (o.wings ? 27 : o.laurel || o.blades ? 30 : 34) : 48;
  const cx = fancy ? CX : 50;
  const cy = fancy ? CY : 50;
  const vb = fancy ? '0 0 120 120' : '0 0 100 100';
  const chevrons = t.division + 1;
  const k = R / 48;
  const anim = animated ? ' rb-anim' : '';

  const metal = `url(#m${id})`;
  const plume = `url(#w${id})`;

  const svg = (
    <svg width={size} height={size} viewBox={vb} role="img" aria-label={t.label} className={'rb rb-' + t.tier.id + anim} style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id={`m${id}`} x1="0.1" y1="0" x2="0.75" y2="1">
          <stop offset="0" stopColor={mix(c, 0.7)} />
          <stop offset="0.28" stopColor={c} />
          <stop offset="0.55" stopColor={shade(c, 0.5)} />
          <stop offset="0.78" stopColor={mix(c, 0.3)} />
          <stop offset="1" stopColor={shade(c, 0.42)} />
        </linearGradient>
        <radialGradient id={`e${id}`} cx="0.5" cy="0.28" r="0.85">
          <stop offset="0" stopColor={shade(c, 0.48)} />
          <stop offset="0.65" stopColor={shade(c, 0.17)} />
          <stop offset="1" stopColor="#090b18" />
        </radialGradient>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={mix(gl, 0.65)} />
          <stop offset="1" stopColor={gl} />
        </linearGradient>
        <linearGradient id={`w${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={mix(gl, 0.55)} />
          <stop offset="0.5" stopColor={c} />
          <stop offset="1" stopColor={shade(c, 0.45)} />
        </linearGradient>
        <radialGradient id={`r${id}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0.35" stopColor={gl} stopOpacity="0.55" />
          <stop offset="1" stopColor={gl} stopOpacity="0" />
        </radialGradient>
        <clipPath id={`c${id}`}>
          <path d={hexPath(cx, cy, R)} />
        </clipPath>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {fancy && o.rays && (
        <g className="rb-rays">
          <circle cx={CX} cy={CY} r="58" fill={`url(#r${id})`} />
          <path d={rays(16, 36, 60)} fill={gl} opacity="0.22" />
        </g>
      )}
      {fancy && o.shards > 0 && (
        <g className="rb-shards">
          {shards(o.shards, R + 30).map((d, i) => (
            <path key={i} d={d} fill={i % 2 ? mix(gl, 0.4) : `url(#g${id})`} opacity={0.85} stroke={shade(c, 0.5)} strokeWidth="0.6" />
          ))}
        </g>
      )}
      {fancy && o.wings > 0 &&
        ([-1, 1] as const).map((s) => (
          <g key={s} className={'rb-wing ' + (s === 1 ? 'rb-wing-r' : 'rb-wing-l')}>
            {wing(s, o.wings, o.span, R).map((f, i) => (
              <g key={i}>
                <path d={f.d} fill={plume} stroke={shade(c, 0.35)} strokeWidth="0.8" />
                <path d={f.kiel} fill="none" stroke={mix(gl, 0.5)} strokeOpacity=".55" strokeWidth="0.9" strokeLinecap="round" />
              </g>
            ))}
          </g>
        ))}
      {fancy && o.horns && (
        <g>
          <path d={`M${CX - 16} ${CY - 18} C${CX - 30} ${CY - 30} ${CX - 30} ${CY - 46} ${CX - 20} ${CY - 54} C${CX - 22} ${CY - 42} ${CX - 16} ${CY - 34} ${CX - 8} ${CY - 26}Z`} fill={metal} stroke={shade(c, 0.4)} strokeWidth="0.7" />
          <path d={`M${CX + 16} ${CY - 18} C${CX + 30} ${CY - 30} ${CX + 30} ${CY - 46} ${CX + 20} ${CY - 54} C${CX + 22} ${CY - 42} ${CX + 16} ${CY - 34} ${CX + 8} ${CY - 26}Z`} fill={metal} stroke={shade(c, 0.4)} strokeWidth="0.7" />
        </g>
      )}
      {fancy && o.blades && (
        <g>
          <path d={`M${CX - 26} ${CY - 6} L${CX - 52} ${CY - 18} L${CX - 40} ${CY + 2} L${CX - 50} ${CY + 14} L${CX - 26} ${CY + 8}Z`} fill={metal} stroke={shade(c, 0.45)} strokeWidth="0.7" />
          <path d={`M${CX + 26} ${CY - 6} L${CX + 52} ${CY - 18} L${CX + 40} ${CY + 2} L${CX + 50} ${CY + 14} L${CX + 26} ${CY + 8}Z`} fill={metal} stroke={shade(c, 0.45)} strokeWidth="0.7" />
        </g>
      )}
      {fancy && o.laurel > 0 && (
        <g>
          <path d={laurel(o.laurel, R).stem} fill="none" stroke={shade(c, 0.6)} strokeWidth="1.6" strokeLinecap="round" />
          {laurel(o.laurel, R).leaves.map((d, i) => (
            <path key={i} d={d} fill={plume} stroke={shade(c, 0.4)} strokeWidth="0.6" />
          ))}
        </g>
      )}

      {/* Kern */}
      <path d={hexPath(cx, cy, R)} fill={metal} />
      <path d={hexPath(cx, cy, R * 0.87)} fill="none" stroke="rgba(0,0,0,.35)" strokeWidth={1.5 * k} />
      <path d={hexPath(cx, cy, R * 0.73)} fill={`url(#e${id})`} />
      <path d={hexPath(cx, cy, R * 0.73)} fill="none" stroke={mix(c, 0.5)} strokeOpacity=".55" strokeWidth={1.1 * k} />
      <path d={`M${cx} ${cy - R * 0.73} L${cx + R * 0.632} ${cy - R * 0.365} L${cx} ${cy - R * 0.1} L${cx - R * 0.632} ${cy - R * 0.365}Z`} fill="#fff" opacity="0.07" />
      {fancy && o.rivets &&
        Array.from({ length: 6 }, (_, i) => {
          const a = (Math.PI / 3) * i - Math.PI / 2;
          return <circle key={i} cx={cx + R * 0.8 * Math.cos(a)} cy={cy + R * 0.8 * Math.sin(a)} r={1.6} fill={mix(c, 0.5)} stroke="rgba(0,0,0,.5)" strokeWidth=".5" />;
        })}
      {Array.from({ length: chevrons }, (_, i) => {
        const y = cy + R * 0.27 - i * R * 0.25 + (chevrons - 1) * R * 0.125;
        const w = R * 0.36;
        const h = R * 0.21;
        return (
          <g key={i}>
            <path d={`M${cx - w} ${y + 1.2 * k} L${cx} ${y - h + 1.2 * k} L${cx + w} ${y + 1.2 * k}`} fill="none" stroke="rgba(0,0,0,.55)" strokeWidth={6.5 * k} strokeLinecap="round" strokeLinejoin="round" />
            <path d={`M${cx - w} ${y} L${cx} ${y - h} L${cx + w} ${y}`} fill="none" stroke={`url(#g${id})`} strokeWidth={6 * k} strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );
      })}
      {animated && (
        <g clipPath={`url(#c${id})`}>
          <rect className="rb-sweep" x={cx - R * 2.4} y={cy - R} width={R * 0.7} height={R * 2} fill={`url(#s${id})`} transform={`rotate(20 ${cx} ${cy})`} />
        </g>
      )}
      <path d={`M${cx} ${cy - R} L${cx + R * 0.866} ${cy - R / 2}`} stroke="#fff" strokeOpacity=".45" strokeWidth={1.2 * k} />

      {/* Krone und Edelstein oben */}
      {fancy && o.crown > 0 && (
        <path
          d={
            o.crown === 3
              ? `M${CX - 13} ${CY - R - 1} L${CX - 15} ${CY - R - 12} L${CX - 6} ${CY - R - 6} L${CX} ${CY - R - 16} L${CX + 6} ${CY - R - 6} L${CX + 15} ${CY - R - 12} L${CX + 13} ${CY - R - 1}Z`
              : `M${CX - 17} ${CY - R - 1} L${CX - 21} ${CY - R - 12} L${CX - 12} ${CY - R - 7} L${CX - 8} ${CY - R - 17} L${CX - 2} ${CY - R - 8} L${CX} ${CY - R - 20} L${CX + 2} ${CY - R - 8} L${CX + 8} ${CY - R - 17} L${CX + 12} ${CY - R - 7} L${CX + 21} ${CY - R - 12} L${CX + 17} ${CY - R - 1}Z`
          }
          fill={`url(#g${id})`}
          stroke={shade(c, 0.4)}
          strokeWidth="0.8"
        />
      )}
      {fancy && o.gem && (
        <g className="rb-gem">
          <path d={`M${CX} ${CY + R + 1} L${CX + 6} ${CY + R + 8} L${CX} ${CY + R + 16} L${CX - 6} ${CY + R + 8}Z`} fill={mix(gl, 0.25)} stroke={shade(c, 0.4)} strokeWidth="0.8" />
          <path d={`M${CX} ${CY + R + 1} L${CX + 6} ${CY + R + 8} L${CX} ${CY + R + 8}Z`} fill="#fff" opacity=".55" />
        </g>
      )}
      {fancy && animated && t.index >= 3 && (
        <g className="rb-sparks" fill="#fff">
          <path d={`M${CX + 24} ${CY - 30} l1.4 4 4 1.4 -4 1.4 -1.4 4 -1.4 -4 -4 -1.4 4 -1.4Z`} />
          <path d={`M${CX - 30} ${CY + 16} l1 3 3 1 -3 1 -1 3 -1 -3 -3 -1 3 -1Z`} />
        </g>
      )}
    </svg>
  );
  return (
    <span
      className={'badge-wrap' + (glow ? ' badge-glow' : '') + (t.tier.id === 'legende' ? ' legende-anim' : '') + (halo ? ' halo' : '')}
      style={{ ['--g' as string]: gl + '88', ['--h' as string]: gl }}
    >
      {svg}
    </span>
  );
}
