import { useEffect, useId, useRef, useState, type PointerEvent } from 'react';
import { fmtDate } from '../format';

export interface Pt {
  x: number;
  y: number;
}

/** Schlankes SVG-Liniendiagramm (ersetzt Recharts/uPlot, siehe DECISIONS.md). */
export function LineChart({
  series,
  height = 170,
  yFormat = (v) => Math.round(v).toString(),
  bands,
  emptyText = 'Noch zu wenig Daten',
}: {
  series: { points: Pt[]; color: string; area?: boolean; dashed?: boolean; label?: string }[];
  height?: number;
  yFormat?: (v: number) => string;
  bands?: { from: number; to: number; color: string }[];
  emptyText?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(320);
  const [hover, setHover] = useState<number | null>(null);
  const gid = useId().replace(/:/g, '');
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver((e) => setW(Math.max(200, e[0].contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  const all = series.flatMap((s) => s.points);
  if (all.length < 1) return <div ref={ref} className="muted small center" style={{ padding: '36px 0' }}>{emptyText}</div>;

  const padL = 36;
  const padR = 10;
  const padT = 12;
  const padB = 22;
  const xs = all.map((p) => p.x);
  const ys = all.map((p) => p.y);
  let x0 = Math.min(...xs);
  let x1 = Math.max(...xs);
  if (x0 === x1) {
    x0 -= 86_400_000 * 3;
    x1 += 86_400_000 * 3;
  }
  let y0 = Math.min(...ys);
  let y1 = Math.max(...ys);
  const pad = (y1 - y0) * 0.15 || Math.max(1, Math.abs(y1) * 0.1);
  y0 -= pad;
  y1 += pad;
  const X = (x: number) => padL + ((x - x0) / (x1 - x0)) * (w - padL - padR);
  const Y = (y: number) => padT + (1 - (y - y0) / (y1 - y0)) * (height - padT - padB);
  const ticks = [y0 + (y1 - y0) * 0.15, (y0 + y1) / 2, y1 - (y1 - y0) * 0.15];
  const main = series[0].points;

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
    const px = e.clientX - rect.left;
    let best = 0;
    let bd = Infinity;
    main.forEach((p, i) => {
      const d = Math.abs(X(p.x) - px);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    setHover(best);
  };

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <svg width={w} height={height} onPointerMove={onMove} onPointerLeave={() => setHover(null)} style={{ touchAction: 'pan-y' }}>
        <defs>
          {series.map((s, i) => (
            <linearGradient key={i} id={`g${gid}${i}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" style={{ stopColor: s.color, stopOpacity: 0.32 }} />
              <stop offset="1" style={{ stopColor: s.color, stopOpacity: 0 }} />
            </linearGradient>
          ))}
        </defs>
        {bands?.map((b, i) => {
          const top = Y(Math.min(b.to, y1));
          const bot = Y(Math.max(b.from, y0));
          if (bot <= top) return null;
          return <rect key={i} x={padL} width={w - padL - padR} y={top} height={bot - top} style={{ fill: b.color }} opacity="0.07" />;
        })}
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={padL} x2={w - padR} y1={Y(t)} y2={Y(t)} stroke="var(--line)" strokeDasharray="3 5" />
            <text x={padL - 6} y={Y(t) + 4} textAnchor="end" fontSize="10.5" fill="var(--faint)">{yFormat(t)}</text>
          </g>
        ))}
        <text x={padL} y={height - 5} fontSize="10.5" fill="var(--faint)">{fmtDate(x0, false)}</text>
        <text x={w - padR} y={height - 5} fontSize="10.5" fill="var(--faint)" textAnchor="end">{fmtDate(x1, false)}</text>
        {series.map((s, i) => {
          if (!s.points.length) return null;
          const d = s.points.map((p, k) => `${k ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join('');
          const area = `${d}L${X(s.points[s.points.length - 1].x).toFixed(1)},${height - padB}L${X(s.points[0].x).toFixed(1)},${height - padB}Z`;
          return (
            <g key={i}>
              {s.area && s.points.length > 1 && <path d={area} fill={`url(#g${gid}${i})`} />}
              <path d={d} fill="none" style={{ stroke: s.color }} strokeWidth={s.dashed ? 1.6 : 2.6} strokeDasharray={s.dashed ? '4 4' : undefined} strokeLinejoin="round" strokeLinecap="round" />
              {!s.dashed && s.points.length <= 40 && s.points.map((p, k) => <circle key={k} cx={X(p.x)} cy={Y(p.y)} r={k === s.points.length - 1 ? 4 : 2.6} style={{ fill: k === s.points.length - 1 ? s.color : 'var(--bg)', stroke: s.color }} strokeWidth="2" />)}
            </g>
          );
        })}
        {hover != null && main[hover] && (
          <g>
            <line x1={X(main[hover].x)} x2={X(main[hover].x)} y1={padT} y2={height - padB} stroke="var(--line-2)" />
            <circle cx={X(main[hover].x)} cy={Y(main[hover].y)} r="5.5" style={{ fill: series[0].color, stroke: 'var(--bg)' }} strokeWidth="2" />
          </g>
        )}
      </svg>
      {hover != null && main[hover] && (
        <div className="chip" style={{ position: 'absolute', top: 0, left: Math.min(Math.max(X(main[hover].x) - 50, 0), w - 110), pointerEvents: 'none', background: 'var(--surface-3)' }}>
          {fmtDate(main[hover].x, false)} · {yFormat(main[hover].y)}
        </div>
      )}
    </div>
  );
}
