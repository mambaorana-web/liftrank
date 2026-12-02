import { useId } from 'react';
import { tierFor, type TierInfo } from '../../ranking/tiers';

function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

const HEX = 'M50 4 90 27v46L50 96 10 73V27Z';
const HEX_IN = 'M50 15 80.5 32.5v35L50 85 19.5 67.5v-35Z';

/** Eigenes Rang-Abzeichen: Sechseck in Stufenfarbe, Unterstufe als 1–3 Winkel. */
export function RankBadge({ elo, info, size = 44, glow = false, unranked = false }: { elo?: number; info?: TierInfo; size?: number; glow?: boolean; unranked?: boolean }) {
  const id = useId().replace(/:/g, '');
  if (unranked || (elo == null && !info)) {
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" aria-label="Noch kein Rang">
        <path d={HEX} fill="none" stroke="var(--line-2)" strokeWidth="5" strokeDasharray="7 7" />
        <text x="50" y="60" textAnchor="middle" fontSize="30" fontWeight="800" fill="var(--faint)">?</text>
      </svg>
    );
  }
  const t = info ?? tierFor(elo!);
  const c = t.tier.color;
  const chevrons = t.division + 1;
  const isLegend = t.tier.id === 'legende';
  const top = t.index >= 6; // Meister & Legende: Krone
  return (
    <span className={'badge-wrap' + (glow ? ' badge-glow' : '') + (isLegend ? ' legende-anim' : '')} style={{ ['--g' as string]: t.tier.glow + '88' }}>
      <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={t.label}>
        <defs>
          <linearGradient id={`o${id}`} x1="0" y1="0" x2="0.4" y2="1">
            <stop offset="0" stopColor={shade(c, 1.35)} />
            <stop offset="0.55" stopColor={c} />
            <stop offset="1" stopColor={shade(c, 0.55)} />
          </linearGradient>
          <linearGradient id={`i${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={shade(c, 0.32)} />
            <stop offset="1" stopColor={shade(c, 0.14)} />
          </linearGradient>
        </defs>
        <path d={HEX} fill={`url(#o${id})`} />
        <path d={HEX_IN} fill={`url(#i${id})`} />
        <path d="M50 15 80.5 32.5 50 50 19.5 32.5Z" fill="#fff" opacity="0.06" />
        {Array.from({ length: chevrons }, (_, i) => {
          const y = 62 - i * 12 + (chevrons - 1) * 6 - (top ? 0 : 4);
          return <path key={i} d={`M33 ${y} 50 ${y - 10} 67 ${y}`} fill="none" stroke={t.tier.glow} strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />;
        })}
        {top && <path d="M38 34 42 26 50 31 58 26 62 34Z" fill={t.tier.glow} />}
      </svg>
    </span>
  );
}
