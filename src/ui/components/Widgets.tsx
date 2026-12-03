import { useId } from 'react';
import { useOverview } from '../../app/hooks';
import { useAppState } from '../../app/store';
import { dayNumber } from '../../rewards/schedule';
import { TIERS, tierFor } from '../../ranking/tiers';
import { fmtKg, todayStr } from '../format';
import { RankBadge } from './RankBadge';

function weekStart(): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

// ======================================================================== Wochenringe
export function WeekRings() {
  const s = useAppState();
  const ws = weekStart();
  const done = s.workouts.filter((w) => !w.deletedAt && w.endedAt && w.startedAt >= ws);
  const sets = done.reduce((a, w) => a + w.exercises.reduce((b, we) => b + we.sets.filter((x) => x.type !== 'warmup').length, 0), 0);
  const today = todayStr();
  const mondayIdx = dayNumber(todayStr(new Date(ws)));
  const last = s.wallet.lastClaimDate ? dayNumber(s.wallet.lastClaimDate) : -1;
  const daysThisWeek = last >= mondayIdx && dayNumber(today) - last <= 1 ? Math.min(s.wallet.streak, last - mondayIdx + 1) : 0;
  const rings = [
    { label: 'Trainings', v: done.length, goal: s.profile.streakTarget, color: 'var(--gold-2)' },
    { label: 'Arbeitssätze', v: sets, goal: 40, color: '#5fd6c9' },
    { label: 'Login-Tage', v: daysThisWeek, goal: 7, color: '#ff7a4d' },
  ];
  return (
    <div className="card widget" data-testid="widget-ringe">
      <div className="row" style={{ gap: 18 }}>
        <svg width="132" height="132" viewBox="0 0 132 132" aria-hidden="true" style={{ flex: 'none' }}>
          {rings.map((r, i) => {
            const rad = 56 - i * 16;
            const c = 2 * Math.PI * rad;
            const f = Math.min(1, r.goal ? r.v / r.goal : 0);
            return (
              <g key={r.label} transform="rotate(-90 66 66)">
                <circle cx="66" cy="66" r={rad} fill="none" style={{ stroke: 'rgba(var(--fg-rgb),.08)' }} strokeWidth="12" />
                <circle cx="66" cy="66" r={rad} fill="none" style={{ stroke: r.color, transition: 'stroke-dashoffset 1.2s cubic-bezier(.22,.8,.2,1)' }} strokeWidth="12" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - f)} />
              </g>
            );
          })}
        </svg>
        <div className="stack" style={{ gap: 10, flex: 1 }}>
          <div className="serif" style={{ fontSize: 20, fontWeight: 600 }}>Diese Woche</div>
          {rings.map((r) => (
            <div key={r.label} className="row" style={{ gap: 8 }}>
              <i style={{ width: 10, height: 10, borderRadius: 5, background: r.color, display: 'inline-block' }} />
              <span className="small" style={{ flex: 1 }}>{r.label}</span>
              <b className="num small">{r.v}/{r.goal}</b>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ======================================================================== Nächstes Ziel
export function NextGoal() {
  const s = useAppState();
  const ov = useOverview();
  const list = s.exercises
    .map((e) => ({ e, r: ov.exercises[e.id] }))
    .filter((x) => x.r?.next && x.r.next.delta > 0)
    .sort((a, b) => a.r!.next!.delta / a.r!.best.e1rm - b.r!.next!.delta / b.r!.best.e1rm)
    .slice(0, 3);
  return (
    <div className="card widget" data-testid="widget-ziel">
      <div className="serif" style={{ fontSize: 20, fontWeight: 600, marginBottom: 10 }}>Nächstes Ziel</div>
      {list.length === 0 && <div className="muted small">Sobald du trainiert hast, siehst du hier, wo der nächste Aufstieg am nächsten ist.</div>}
      <div className="stack" style={{ gap: 12 }}>
        {list.map(({ e, r }) => (
          <div key={e.id} className="row" style={{ gap: 12 }}>
            <RankBadge info={r!.tier} size={36} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="spread small">
                <b style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.name}</b>
                <span className="num" style={{ color: 'var(--gold-2)', fontWeight: 700, flex: 'none' }}>+{fmtKg(r!.next!.delta)} kg</span>
              </div>
              <div className="progress" style={{ marginTop: 6 }}>
                <i style={{ width: `${Math.round(r!.tier.progress * 100)}%`, background: `linear-gradient(90deg, ${r!.tier.tier.color}, ${r!.tier.tier.glow})`, color: r!.tier.tier.glow }} />
              </div>
              <div className="tiny muted" style={{ marginTop: 4 }}>bis {r!.next!.label}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ======================================================================== Rang-Uhr
const START = 135; // Grad (unten links)
const SWEEP = 270;
function polar(cx: number, cy: number, r: number, deg: number) {
  const t = (deg * Math.PI) / 180;
  return [cx + r * Math.cos(t), cy + r * Math.sin(t)];
}
function arc(cx: number, cy: number, r: number, a0: number, a1: number) {
  const [x0, y0] = polar(cx, cy, r, a0);
  const [x1, y1] = polar(cx, cy, r, a1);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

export function RankWatch() {
  const s = useAppState();
  const ov = useOverview();
  const id = useId().replace(/:/g, '');
  const elo = ov.overall?.elo ?? 0;
  const ang = START + (Math.min(2000, elo) / 2000) * SWEEP;
  const [hx, hy] = polar(120, 120, 82, ang);
  const [tx, ty] = polar(120, 120, -12, ang);
  const tier = ov.overall ? tierFor(elo) : null;
  return (
    <div className="card widget center" data-testid="widget-uhr" style={{ padding: '18px 12px' }}>
      <svg viewBox="0 0 240 240" style={{ width: '100%', maxWidth: 260, margin: '0 auto', display: 'block' }} role="img" aria-label={`Rang-Uhr: ${ov.overall ? `${elo} Elo, ${tier!.label}` : 'noch kein Rang'}`}>
        <defs>
          <radialGradient id={`f${id}`} cx="0.5" cy="0.35" r="0.75">
            <stop offset="0" style={{ stopColor: 'var(--panel-a)' }} />
            <stop offset="1" style={{ stopColor: 'var(--ink)' }} />
          </radialGradient>
          <linearGradient id={`b${id}`} x1="0" y1="0" x2="0.3" y2="1">
            <stop offset="0" stopColor="#ffffff" stopOpacity=".55" />
            <stop offset=".5" style={{ stopColor: 'var(--gold-3)' }} />
            <stop offset="1" stopColor="#ffffff" stopOpacity=".35" />
          </linearGradient>
        </defs>
        <circle cx="120" cy="120" r="114" fill={`url(#b${id})`} />
        <circle cx="120" cy="120" r="108" fill={`url(#f${id})`} />
        {TIERS.map((t) => (
          <path key={t.id} d={arc(120, 120, 96, START + (t.min / 2000) * SWEEP + 0.6, START + ((t.max + 1) / 2000) * SWEEP - 0.6)} fill="none" stroke={t.color} strokeWidth="6" strokeLinecap="butt" opacity={tier && t.id === tier.tier.id ? 1 : 0.45} />
        ))}
        {Array.from({ length: 41 }, (_, i) => {
          const a = START + (i / 40) * SWEEP;
          const major = i % 10 === 0;
          const [x0, y0] = polar(120, 120, major ? 80 : 84, a);
          const [x1, y1] = polar(120, 120, 89, a);
          return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} style={{ stroke: major ? 'var(--text)' : 'rgba(var(--fg-rgb),.4)' }} strokeWidth={major ? 2.2 : 1} />;
        })}
        {[0, 500, 1000, 1500, 2000].map((v) => {
          const [x, y] = polar(120, 120, 67, START + (v / 2000) * SWEEP);
          return <text key={v} x={x} y={y + 4} textAnchor="middle" fontSize="11" style={{ fill: 'var(--muted)', fontFamily: 'var(--serif)' }}>{v}</text>;
        })}
        <text x="120" y="172" textAnchor="middle" fontSize="34" style={{ fill: 'var(--text)', fontFamily: 'var(--serif)' }}>{ov.overall ? elo : '–'}</text>
        <text x="120" y="190" textAnchor="middle" fontSize="12" fontStyle="italic" style={{ fill: tier?.tier.glow ?? 'var(--muted)', fontFamily: 'var(--serif)' }}>{tier?.label ?? 'Noch kein Rang'}</text>
        <text x="120" y="206" textAnchor="middle" fontSize="9" style={{ fill: 'var(--muted)' }}>Streak {s.wallet.streak} · {s.wallet.coins} Coins</text>
        <line x1={tx} y1={ty} x2={hx} y2={hy} style={{ stroke: 'var(--gold-2)', transition: 'all 1.2s' }} strokeWidth="3" strokeLinecap="round" />
        <circle cx="120" cy="120" r="6" style={{ fill: 'var(--gold-2)' }} />
        <circle cx="120" cy="120" r="2.5" style={{ fill: 'var(--ink)' }} />
      </svg>
    </div>
  );
}

export function ActiveWidgets() {
  const { wallet } = useAppState();
  if (!wallet.widgets.length) return null;
  const order = ['uhr', 'ringe', 'ziel'].filter((w) => wallet.widgets.includes(w));
  return (
    <div style={{ marginBottom: 14 }}>
      {order.map((w) => (w === 'uhr' ? <RankWatch key={w} /> : w === 'ringe' ? <WeekRings key={w} /> : <NextGoal key={w} />))}
    </div>
  );
}

