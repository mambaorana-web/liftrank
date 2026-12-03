import { useId } from 'react';
import { tierFor, type TierInfo } from '../../ranking/tiers';

function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.min(255, Math.max(0, Math.round(v * f)));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}
function mix(hex: string, w: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.round(v + (255 - v) * w);
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

const HEX = 'M50 3 91 26.5v47L50 97 9 73.5v-47Z';
const HEX_RIM = 'M50 9.5 85.5 30v40L50 90.5 14.5 70V30Z';
const HEX_IN = 'M50 16 79.5 33v34L50 84 20.5 67V33Z';

/** Eigenes Rang-Abzeichen im Metall-Look: geschliffener Rahmen, dunkles Emaille-Feld, gravierte Winkel (1–3 = Unterstufe). */
export function RankBadge({ elo, info, size = 44, glow = false, unranked = false, halo = false }: { elo?: number; info?: TierInfo; size?: number; glow?: boolean; unranked?: boolean; halo?: boolean }) {
  const id = useId().replace(/:/g, '');
  if (unranked || (elo == null && !info)) {
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" aria-label="Noch kein Rang">
        <path d={HEX} style={{ fill: 'rgba(var(--fg-rgb),.03)', stroke: 'rgba(var(--acc-rgb),.25)' }} strokeWidth="3" strokeDasharray="6 6" />
        <text x="50" y="61" textAnchor="middle" fontSize="30" fontFamily="ui-serif, Georgia, serif" style={{ fill: 'rgba(var(--acc-rgb),.45)' }}>?</text>
      </svg>
    );
  }
  const t = info ?? tierFor(elo!);
  const c = t.tier.color;
  const chevrons = t.division + 1;
  const isLegend = t.tier.id === 'legende';
  const crown = t.index >= 6;
  const svg = (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={t.label}>
      <defs>
        <linearGradient id={`m${id}`} x1="0.1" y1="0" x2="0.75" y2="1">
          <stop offset="0" stopColor={mix(c, 0.65)} />
          <stop offset="0.3" stopColor={c} />
          <stop offset="0.55" stopColor={shade(c, 0.55)} />
          <stop offset="0.78" stopColor={mix(c, 0.25)} />
          <stop offset="1" stopColor={shade(c, 0.45)} />
        </linearGradient>
        <radialGradient id={`e${id}`} cx="0.5" cy="0.3" r="0.8">
          <stop offset="0" stopColor={shade(c, 0.42)} />
          <stop offset="0.7" stopColor={shade(c, 0.16)} />
          <stop offset="1" stopColor="#0a0c1a" />
        </radialGradient>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={mix(t.tier.glow, 0.6)} />
          <stop offset="1" stopColor={t.tier.glow} />
        </linearGradient>
      </defs>
      <path d={HEX} fill={`url(#m${id})`} />
      <path d={HEX_RIM} fill="none" stroke="rgba(0,0,0,.35)" strokeWidth="1.5" />
      <path d={HEX_IN} fill={`url(#e${id})`} />
      <path d={HEX_IN} fill="none" stroke={mix(c, 0.5)} strokeOpacity=".55" strokeWidth="1" />
      <path d="M50 16 79.5 33 50 46 20.5 33Z" fill="#fff" opacity="0.07" />
      {Array.from({ length: chevrons }, (_, i) => {
        const y = 63 - i * 12 + (chevrons - 1) * 6 - (crown ? 0 : 4);
        return (
          <g key={i}>
            <path d={`M33 ${y + 1.2} 50 ${y - 8.8} 67 ${y + 1.2}`} fill="none" stroke="rgba(0,0,0,.55)" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d={`M33 ${y} 50 ${y - 10} 67 ${y}`} fill="none" stroke={`url(#g${id})`} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );
      })}
      {crown && <path d="M38 35 41.5 26.5 50 32 58.5 26.5 62 35Z" fill={`url(#g${id})`} />}
      <path d="M50 3 91 26.5" stroke="#fff" strokeOpacity=".45" strokeWidth="1.2" />
    </svg>
  );
  return (
    <span
      className={'badge-wrap' + (glow ? ' badge-glow' : '') + (isLegend ? ' legende-anim' : '') + (halo ? ' halo' : '')}
      style={{ ['--g' as string]: t.tier.glow + '88', ['--h' as string]: t.tier.glow }}
    >
      {svg}
    </span>
  );
}
