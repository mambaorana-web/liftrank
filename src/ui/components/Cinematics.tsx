/**
 * Cinematische Momente (2.2):
 *  - Flammen-Evolution: wenn eine Serie die nächste Flammenstufe erreicht (ab „Glut“)
 *  - Schrittziel geknackt
 * Beide als Vollbild mit Kinobalken, Lichtblitz, Schockwelle und Funkenregen; bei „Bewegung reduzieren“ ohne Animation.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { celebrateSteps, getState, markFlameSeen, useAppState } from '../../app/store';
import { weekStreak } from '../../ranking/progress';
import { stepStreak } from '../../steps/pedometer';
import { fmtInt, todayStr } from '../format';
import { Flame, flameStage, type FlameUnit } from './Flame';
import { haptic } from './kit';

type Kind = 'login' | 'weeks' | 'steps';
interface Evolve {
  kind: Kind;
  from: number;
  to: number;
  value: number;
  unit: FlameUnit;
}
interface StepsHit {
  steps: number;
  goal: number;
  coins: number;
  streak: number;
}

const KIND_TEXT: Record<Kind, (v: number) => string> = {
  login: (v) => `${v} Tage in Folge in LiftRank`,
  weeks: (v) => `${v} Wochen in Folge dein Trainingsziel geschafft`,
  steps: (v) => `${v} Tage in Folge dein Schrittziel erreicht`,
};
const STAGE_LINE = ['', 'Der erste Funke.', 'Die Glut wird stärker.', 'So heiß, dass sie blau brennt.', 'Reines Plasma.', 'Hell wie die Sonne.', 'Aus der Asche: Phönix.'];

const shift = (d: string, n: number) => todayStr(new Date(new Date(d + 'T12:00:00').getTime() + n * 86_400_000));
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Beobachtet alle Serien und löst die Evolution aus. Erste Beobachtung (oder Rückfall) wird still gemerkt. */
export function CinematicsHost() {
  const s = useAppState();
  const [queue, setQueue] = useState<Evolve[]>([]);
  const [steps, setSteps] = useState<StepsHit | null>(null);
  const today = todayStr();

  const values = useMemo(
    () => ({
      login: { v: s.wallet.lastClaimDate && (s.wallet.lastClaimDate === today || s.wallet.lastClaimDate === shift(today, -1)) ? s.wallet.streak : 0, unit: 'days' as const },
      weeks: { v: weekStreak(s.workouts, s.profile.streakTarget), unit: 'weeks' as const },
      steps: { v: stepStreak(s.steps.days, s.steps.goal, today, shift), unit: 'days' as const },
    }),
    [s.wallet.streak, s.wallet.lastClaimDate, s.workouts, s.profile.streakTarget, s.steps.days, s.steps.goal, today],
  );

  useEffect(() => {
    if (!s.ready) return;
    const seen = s.wallet.flameSeen ?? {};
    for (const kind of ['login', 'weeks', 'steps'] as const) {
      const { v, unit } = values[kind];
      const stage = flameStage(v, unit).index;
      const prev = seen[kind];
      if (prev == null || stage < prev) {
        markFlameSeen(kind, stage);
      } else if (stage > prev) {
        markFlameSeen(kind, stage);
        // Die ersten beiden Stufen (Funke) kommen ohne großes Kino aus
        if (stage >= 2) setQueue((q) => [...q, { kind, from: prev, to: stage, value: v, unit }]);
      }
    }
  }, [s.ready, values, s.wallet.flameSeen]);

  // Schrittziel heute erreicht?
  const todaySteps = s.steps.days[today]?.steps ?? 0;
  useEffect(() => {
    if (!s.ready || todaySteps < s.steps.goal || s.steps.celebrated.includes(today)) return;
    const r = celebrateSteps(today);
    if (r.first) setSteps({ steps: todaySteps, goal: s.steps.goal, coins: r.coins, streak: stepStreak(getState().steps.days, s.steps.goal, today, shift) });
  }, [s.ready, todaySteps, s.steps.goal, s.steps.celebrated, today]);

  const cur = queue[0];
  return (
    <>
      {steps && !cur && <StepsCinematic hit={steps} onDone={() => setSteps(null)} />}
      {cur && <FlameEvolution ev={cur} onDone={() => setQueue((q) => q.slice(1))} />}
    </>
  );
}

function Embers({ n = 36, color }: { n?: number; color: string }) {
  return (
    <div className="cin-embers" aria-hidden="true">
      {Array.from({ length: n }, (_, k) => {
        const a = (k / n) * Math.PI * 2 + (k % 3) * 0.3;
        const d = 120 + ((k * 37) % 140);
        return <i key={k} style={{ ['--tx' as string]: `${Math.cos(a) * d}px`, ['--ty' as string]: `${Math.sin(a) * d - 40}px`, ['--dl' as string]: `${1 + (k % 6) * 0.05}s`, ['--sz' as string]: `${3 + (k % 4) * 2}px`, background: k % 4 ? color : '#fff' }} />;
      })}
    </div>
  );
}

export function FlameEvolution({ ev, onDone }: { ev: Evolve; onDone: () => void }) {
  const from = flameStage(0, ev.unit);
  const to = flameStage(ev.value, ev.unit);
  const fromStage = { ...from, index: ev.from };
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const t = setTimeout(() => haptic('success', 'flame'), reduced() ? 0 : 350);
    const f = setTimeout(() => btn.current?.focus(), 1900);
    return () => {
      clearTimeout(t);
      clearTimeout(f);
    };
  }, []);
  return (
    <div className="cin cin-flame" role="dialog" aria-modal="true" aria-label={`Neue Flammenstufe: ${to.name}`} style={{ ['--c1' as string]: to.colors[0], ['--c2' as string]: to.colors[1], ['--c3' as string]: to.colors[2] }} data-testid="flame-evolution">
      <div className="cin-bars" aria-hidden="true" />
      <div className="cin-rays" aria-hidden="true" />
      <div className="cin-stage">
        <div className="cin-old"><Flame value={0} stage={fromStage.index} unit={ev.unit} size={120} /></div>
        <div className="cin-flash" aria-hidden="true" />
        <div className="cin-wave" aria-hidden="true" />
        <div className="cin-wave w2" aria-hidden="true" />
        <div className="cin-new"><Flame value={ev.value} unit={ev.unit} size={150} /></div>
        <Embers color={to.colors[1]} />
      </div>
      <div className="cin-text">
        <div className="cin-kicker">Neue Flammenstufe</div>
        <div className="cin-title serif">{to.name}</div>
        <div className="cin-sub">{STAGE_LINE[to.index]} {KIND_TEXT[ev.kind](ev.value)}.</div>
        {to.next != null && <div className="cin-next tiny">Nächste Stufe bei {to.next} {ev.unit === 'weeks' ? 'Wochen' : 'Tagen'}</div>}
      </div>
      <button ref={btn} className="btn primary cin-btn" onClick={onDone} data-testid="flame-continue">Weiter</button>
    </div>
  );
}

export function StepsCinematic({ hit, onDone }: { hit: StepsHit; onDone: () => void }) {
  const r = 92;
  const c = 2 * Math.PI * r;
  const [n, setN] = useState(reduced() ? hit.steps : Math.round(hit.steps * 0.7));
  useEffect(() => {
    if (reduced()) return;
    const start = performance.now();
    let raf = 0;
    const from = hit.steps * 0.7;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / 1100);
      setN(Math.round(from + (hit.steps - from) * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const h = setTimeout(() => haptic('success', 'steps'), 1150);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(h);
    };
  }, [hit.steps]);
  return (
    <div className="cin cin-steps" role="dialog" aria-modal="true" aria-label="Schrittziel erreicht" data-testid="steps-cinematic">
      <div className="cin-bars" aria-hidden="true" />
      <div className="cin-rays" aria-hidden="true" />
      <div className="cin-stage">
        <svg className="cin-ring" viewBox="0 0 220 220" width="220" height="220" aria-hidden="true">
          <defs>
            <linearGradient id="cinStepGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fff3c4" />
              <stop offset="60%" stopColor="var(--gold-2, #e6c27a)" />
              <stop offset="100%" stopColor="#c8892e" />
            </linearGradient>
          </defs>
          <circle cx="110" cy="110" r={r} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="12" />
          <circle className="cin-ring-fill" cx="110" cy="110" r={r} fill="none" stroke="url(#cinStepGrad)" strokeWidth="12" strokeLinecap="round" strokeDasharray={c} style={{ ['--c' as string]: c }} transform="rotate(-90 110 110)" />
          <g className="cin-comet" style={{ transformOrigin: '110px 110px' }}>
            <circle cx="110" cy={110 - r} r="9" fill="#fff" />
            <circle cx="110" cy={110 - r} r="18" fill="rgba(255,236,170,.35)" />
          </g>
        </svg>
        <div className="cin-ring-label">
          <div className="serif num cin-big">{fmtInt(n)}</div>
          <div className="tiny muted">von {fmtInt(hit.goal)} Schritten</div>
        </div>
        <div className="cin-flash" aria-hidden="true" />
        <div className="cin-wave" aria-hidden="true" />
        <Embers color="#ffd36b" n={30} />
      </div>
      <div className="cin-text">
        <div className="cin-kicker">Heute geschafft</div>
        <div className="cin-title serif">Schrittziel geknackt</div>
        <div className="cin-sub">
          {hit.streak > 1 ? `${hit.streak} Tage in Folge.` : 'Weiter so morgen.'}
          {hit.coins ? ` +${hit.coins} Coins.` : ''}
        </div>
      </div>
      <button className="btn primary cin-btn" onClick={onDone} data-testid="steps-continue">Weiter</button>
    </div>
  );
}
