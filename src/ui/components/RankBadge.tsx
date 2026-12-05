import { useId } from 'react';
import { tierFor, type TierInfo } from '../../ranking/tiers';
import { Emblem, EmblemDefs, shade } from './Emblems';

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function tierRgba(hex: string, a: number): string {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

const ROMAN = ['III', 'II', 'I'];

/**
 * Rang-Abzeichen: pro Stufe eine eigene Illustration, die zum Namen passt (siehe Emblems.tsx).
 * Unterstufen bauen das Motiv aus: III schlicht, II mit Zubehör (Hammer, Helmbusch, Schwerter, Lorbeer, Flügel …),
 * I mit allen Details (Funken, Strahlen, Heiligenschein, Flammen, Funkeln). Ab 56 px mit Aura und Banner (III–I).
 * `animated`: Funken, Flügelschlag, Augenglühen, Funkeln (respektiert „Bewegung reduzieren“).
 */
export function RankBadge({ elo, info, size = 44, glow = false, unranked = false, halo = false, animated = false, ornate }: { elo?: number; info?: TierInfo; size?: number; glow?: boolean; unranked?: boolean; halo?: boolean; animated?: boolean; ornate?: boolean }) {
  const id = useId().replace(/:/g, '');
  if (unranked || (elo == null && !info)) {
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" aria-label="Noch kein Rang">
        <path d="M50 4 89.8 27v46L50 96 10.2 73V27Z" style={{ fill: 'rgba(var(--fg-rgb),.03)', stroke: 'rgba(var(--acc-rgb),.25)' }} strokeWidth="3" strokeDasharray="6 6" />
        <text x="50" y="61" textAnchor="middle" fontSize="30" fontFamily="ui-serif, Georgia, serif" style={{ fill: 'rgba(var(--acc-rgb),.45)' }}>?</text>
      </svg>
    );
  }
  const t = info ?? tierFor(elo!);
  const c = t.tier.color;
  const gl = t.tier.glow;
  const rich = ornate ?? size >= 56;
  const svg = (
    <svg width={size} height={size} viewBox={rich ? '0 0 120 124' : '4 4 112 112'} role="img" aria-label={t.label} className={'rb rb-' + t.tier.id + (animated ? ' rb-anim' : '')} style={{ overflow: 'visible' }}>
      <defs>
        <EmblemDefs id={id} c={c} gl={gl} />
      </defs>
      <Emblem tierId={t.tier.id} id={id} c={c} gl={gl} rich={rich} lv={t.division} />
      {rich && (
        <g>
          <path d="M34 104 L86 104 L92 111 L86 118 L34 118 L28 111Z" fill={`url(#m${id})`} stroke={shade(c, 0.3)} strokeWidth="1" />
          {t.division >= 1 && <path d="M28 111 L20 106 L24 111 L20 116Z M92 111 L100 106 L96 111 L100 116Z" fill={shade(c, 0.55)} />}
          {t.division >= 2 && (
            <g className="em-gems">
              <path d="M30 111 L33 108 L36 111 L33 114Z M84 111 L87 108 L90 111 L87 114Z" fill={gl} stroke={shade(c, 0.3)} strokeWidth=".5" />
            </g>
          )}
          <text x="60" y="115.2" textAnchor="middle" fontSize="11" fontWeight="700" fontFamily="ui-serif, Georgia, 'Times New Roman', serif" fill="#120d06" letterSpacing="1">{ROMAN[t.division]}</text>
        </g>
      )}
    </svg>
  );
  return (
    <span
      className={'badge-wrap' + (glow ? ' badge-glow' : '') + (t.tier.id === 'legende' && !rich ? ' legende-anim' : '') + (halo ? ' halo' : '')}
      style={{ ['--g' as string]: gl + '88', ['--h' as string]: gl }}
    >
      {svg}
    </span>
  );
}
