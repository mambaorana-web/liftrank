/**
 * Netzdiagramm (Radar) für den Freundes-Vergleich: eine Achse je Muskelgruppe, Werte 0–2000 Elo.
 * Bis zu zwei Profile übereinander, jedes in seiner Kartenfarbe. Achsen ohne Daten (bei beiden) sind grau beschriftet.
 */
export interface RadarAxis {
  id: string;
  label: string;
}

export interface RadarSeries {
  label: string;
  color: string;
  /** Wert je Achsen-ID (null = keine Daten) */
  values: Record<string, number | null | undefined>;
}

const MAX = 2000;

export function radarPoints(axes: RadarAxis[], values: RadarSeries['values'], r: number, cx: number, cy: number): [number, number][] {
  const n = axes.length;
  return axes.map((a, i) => {
    const v = values[a.id];
    const f = v == null ? 0 : Math.max(0, Math.min(1, v / MAX));
    const ang = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [cx + Math.cos(ang) * r * f, cy + Math.sin(ang) * r * f];
  });
}

export function RadarChart({ axes, series, size = 320 }: { axes: RadarAxis[]; series: RadarSeries[]; size?: number }) {
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 76;
  const n = axes.length;
  if (n < 3) return null;
  const ring = (f: number) =>
    axes
      .map((_, i) => {
        const ang = -Math.PI / 2 + (i * 2 * Math.PI) / n;
        return `${(cx + Math.cos(ang) * r * f).toFixed(1)},${(cy + Math.sin(ang) * r * f).toFixed(1)}`;
      })
      .join(' ');
  const desc = series
    .map((s) => `${s.label}: ${axes.map((a) => `${a.label} ${s.values[a.id] == null ? 'keine Daten' : Math.round(s.values[a.id]!)}`).join(', ')}`)
    .join('. ');
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width="100%" style={{ maxWidth: size, display: 'block', margin: '0 auto' }} role="img" aria-label={`Muskelgruppen im Vergleich. ${desc}`} data-testid="radar">
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <polygon key={f} points={ring(f)} fill="none" stroke="var(--line)" strokeWidth={f === 1 ? 1.2 : 1} />
      ))}
      {axes.map((a, i) => {
        const ang = -Math.PI / 2 + (i * 2 * Math.PI) / n;
        const x2 = cx + Math.cos(ang) * r;
        const y2 = cy + Math.sin(ang) * r;
        const lx = cx + Math.cos(ang) * (r + 12);
        const ly = cy + Math.sin(ang) * (r + 12) + Math.sin(ang) * 6;
        const has = series.some((s) => s.values[a.id] != null);
        const anchor = Math.abs(Math.cos(ang)) < 0.2 ? 'middle' : Math.cos(ang) > 0 ? 'start' : 'end';
        return (
          <g key={a.id}>
            <line x1={cx} y1={cy} x2={x2} y2={y2} stroke="var(--line)" />
            <text x={lx} y={ly + 4} textAnchor={anchor} fontSize="12.5" fontWeight={600} fill={has ? 'var(--text-2)' : 'var(--faint)'}>
              {a.label}
            </text>
          </g>
        );
      })}
      {series.map((s, si) => {
        const pts = radarPoints(axes, s.values, r, cx, cy);
        return (
          <g key={si} className="fr-radar-poly" style={{ animationDelay: `${si * 120}ms` }}>
            <polygon points={pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')} style={{ fill: s.color, stroke: s.color }} fillOpacity={0.18} strokeWidth={2.2} strokeLinejoin="round" />
            {pts.map((p, i) => (s.values[axes[i].id] == null ? null : <circle key={i} cx={p[0]} cy={p[1]} r={3.2} style={{ fill: s.color }} />))}
          </g>
        );
      })}
    </svg>
  );
}
