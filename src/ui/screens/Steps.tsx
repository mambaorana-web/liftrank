/**
 * Schritte (2.2): Ziel wählen, Tagesring, Woche, Serie mit Flamme.
 * Quellen:
 *  - App-Store-Version: automatisch aus Apple Health / Health Connect
 *  - Browser: Live-Zähler (Bewegungssensor, solange LiftRank offen ist) oder Wert eintragen
 */
import { useEffect, useRef, useState } from 'react';
import { recordSteps, setStepGoal, useAppState } from '../../app/store';
import { healthAvailable, platform } from '../../native/bridge';
import { StepDetector, stepStats, stepStreak } from '../../steps/pedometer';
import { linkHealth, syncHealthSteps } from '../../steps/sync';
import { bodyweightAt } from '../../ranking/engine';
import { fmtInt, fmtKg, todayStr } from '../format';
import { Icon } from '../icons';
import { haptic, NumberField, Segmented, Sheet, toast } from '../components/kit';
import { Flame, flameStage } from '../components/Flame';

const DAY = 86_400_000;
const shift = (d: string, n: number) => todayStr(new Date(new Date(d + 'T12:00:00').getTime() + n * DAY));
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const SOURCE_LABEL = { health: platform() === 'android' ? 'Health Connect' : 'Apple Health', live: 'Live gezählt', manual: 'Eingetragen' } as const;

const IOS_HELP = 'LiftRank darf deine Schritte nicht lesen. So erlaubst du es: Health-App öffnen › oben rechts auf dein Profilbild › Apps › LiftRank › „Schritte“ einschalten. Danach hier auf „Aktualisieren“ tippen.';
const ANDROID_HELP = 'LiftRank darf deine Schritte nicht lesen. Öffne Health Connect › App-Berechtigungen › LiftRank und erlaube „Schritte“. Danach hier noch einmal tippen.';

function StepRing({ steps, goal, size = 92, stroke = 9 }: { steps: number; goal: number; size?: number; stroke?: number }) {
  const r = size / 2 - stroke;
  const c = 2 * Math.PI * r;
  const f = goal > 0 ? Math.min(1, steps / goal) : 0;
  const done = steps >= goal;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className={done ? 'step-ring done' : 'step-ring'}>
      <defs>
        <linearGradient id="stepGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7cf0c8" />
          <stop offset="100%" stopColor="#3fb0ff" />
        </linearGradient>
      </defs>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" style={{ stroke: 'rgba(var(--fg-rgb),.08)' }} strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={done ? 'var(--gold-2)' : 'url(#stepGrad)'}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - f)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: 'stroke-dashoffset 1s cubic-bezier(.22,.8,.2,1)' }}
      />
    </svg>
  );
}

export function StepsCard() {
  const s = useAppState();
  const [open, setOpen] = useState(false);
  const today = todayStr();
  const day = s.steps.days[today];
  const steps = day?.steps ?? 0;
  const goal = s.steps.goal;
  const streak = stepStreak(s.steps.days, goal, today, shift);
  return (
    <>
      <button className="card press steps-card" onClick={() => setOpen(true)} data-testid="steps-card" style={{ width: '100%', textAlign: 'left' }}>
        <div className="row" style={{ gap: 14 }}>
          <div style={{ position: 'relative', width: 78, height: 78, flex: 'none' }}>
            <StepRing steps={steps} goal={goal} size={78} stroke={8} />
            <span style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}><Icon name="steps" size={24} /></span>
          </div>
          <div className="grow" style={{ minWidth: 0 }}>
            <div className="small muted">Schritte heute</div>
            <div className="num" style={{ fontSize: 26, fontWeight: 700, lineHeight: 1.15 }} data-testid="steps-today">{fmtInt(steps)}</div>
            <div className="tiny muted">
              von {fmtInt(goal)}
              {day ? ` · ${SOURCE_LABEL[day.source]}` : s.steps.healthLinked ? ` · ${SOURCE_LABEL.health}` : ''}
            </div>
          </div>
          <div className="center" style={{ flex: 'none' }}>
            <Flame value={streak} size={34} />
            <div className="tiny muted num">{streak} {streak === 1 ? 'Tag' : 'Tage'}</div>
          </div>
        </div>
      </button>
      <StepsSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}

const PRESETS = [6000, 8000, 10000, 12000, 15000];

export function StepsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useAppState();
  const today = todayStr();
  const goal = s.steps.goal;
  const steps = s.steps.days[today]?.steps ?? 0;
  const [native, setNative] = useState(false);
  const [manual, setManual] = useState<number | null>(null);
  const [healthErr, setHealthErr] = useState(false);
  const isIOS = platform() === 'ios';
  const [custom, setCustom] = useState(!PRESETS.includes(goal));
  useEffect(() => {
    if (open) {
      healthAvailable().then(setNative);
      setManual(null);
      if (s.steps.healthLinked) syncHealthSteps(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const bw = bodyweightAt(s.bodyweights, s.profile.bodyweightKg, Date.now());
  const st = stepStats(steps, s.profile.heightCm, bw.known ? bw.kg : undefined);
  const week = Array.from({ length: 7 }, (_, i) => shift(today, i - 6));
  const max = Math.max(goal, ...week.map((d) => s.steps.days[d]?.steps ?? 0));
  const streak = stepStreak(s.steps.days, goal, today, shift);
  const fl = flameStage(streak);
  const avg = Math.round(week.slice(0, 6).reduce((a, d) => a + (s.steps.days[d]?.steps ?? 0), 0) / 6);

  return (
    <Sheet open={open} onClose={onClose} title="Schritte" wide>
      <div className="stack" data-testid="steps-sheet">
        <div className="row" style={{ gap: 18 }}>
          <div style={{ position: 'relative', width: 150, height: 150, flex: 'none' }}>
            <StepRing steps={steps} goal={goal} size={150} stroke={12} />
            <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
              <div>
                <div className="serif num" style={{ fontSize: 32, lineHeight: 1 }}>{fmtInt(steps)}</div>
                <div className="tiny muted">{steps >= goal ? 'Ziel erreicht' : `noch ${fmtInt(goal - steps)}`}</div>
              </div>
            </div>
          </div>
          <div className="stack" style={{ gap: 8, flex: 1 }}>
            <div className="kpi"><div className="v num">{fmtKg(st.km, 1)} km</div><div className="l">Strecke (geschätzt)</div></div>
            <div className="kpi"><div className="v num">≈ {fmtInt(st.kcal)}</div><div className="l">kcal durchs Gehen</div></div>
          </div>
        </div>

        <div className="steps-week" aria-label="Schritte der letzten 7 Tage">
          {week.map((d) => {
            const v = s.steps.days[d]?.steps ?? 0;
            const hit = v >= goal;
            return (
              <div key={d} className={'sw-col' + (d === today ? ' today' : '')} title={`${fmtInt(v)} Schritte`}>
                <div className="sw-bar"><i className={hit ? 'hit' : ''} style={{ height: `${Math.max(3, (v / max) * 100)}%` }} /></div>
                <span className="tiny">{WD[new Date(d + 'T12:00:00').getDay()]}</span>
              </div>
            );
          })}
          <div className="sw-goal" style={{ bottom: `calc(${(goal / max) * 100}% * .78 + 22px)` }} aria-hidden="true" />
        </div>
        <div className="row" style={{ gap: 12, alignItems: 'center' }}>
          <Flame value={streak} size={44} />
          <div className="small">
            <b>{streak} {streak === 1 ? 'Tag' : 'Tage'} Schritte-Serie</b> · {fl.name}
            <div className="tiny muted">{fl.next != null ? `Nächste Flammenstufe bei ${fl.next} Tagen.` : 'Höchste Flammenstufe erreicht.'} Ø letzte 6 Tage: {fmtInt(avg)}</div>
          </div>
        </div>

        <div className="field">
          <span>Tagesziel</span>
          <Segmented
            value={custom ? 'eigen' : String(goal)}
            onChange={(v) => {
              if (v === 'eigen') return setCustom(true);
              setCustom(false);
              setStepGoal(Number(v));
              haptic();
            }}
            options={[...PRESETS.map((p) => ({ value: String(p), label: `${p / 1000}k` })), { value: 'eigen', label: 'Eigen' }]}
          />
          {custom && <NumberField value={goal} step={500} min={1000} max={50000} onChange={(v) => v && setStepGoal(v)} ariaLabel="Eigenes Schrittziel" />}
          <small className="muted">Für Jugendliche empfehlen Studien etwa 10.000–12.000 Schritte am Tag (zusätzlich zum Training).</small>
        </div>

        <div className="section-title" style={{ marginTop: 4 }}>Woher kommen die Schritte?</div>
        {native ? (
          <div className="card" style={{ margin: 0 }}>
            {s.steps.healthLinked ? (
              <div className="spread">
                <div className="small">
                  <b>Mit {SOURCE_LABEL.health} verbunden</b>
                  <div className="tiny muted">Automatisch aktualisiert{s.steps.lastSync ? ` · zuletzt ${new Date(s.steps.lastSync).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}` : ''}</div>
                </div>
                <button className="btn sm" onClick={() => syncHealthSteps(true).then((ok) => { setHealthErr(!ok); toast(ok ? 'Schritte aktualisiert' : 'Kein Zugriff auf die Schritte', undefined, 5000); })}>Aktualisieren</button>
              </div>
            ) : (
              <>
                <div className="small">LiftRank kann deine Schritte automatisch aus {SOURCE_LABEL.health} übernehmen – auch die deiner Apple Watch. Es wird nur gelesen, nichts verändert.</div>
                <button className="btn primary block mt" onClick={() => linkHealth().then((ok) => { setHealthErr(!ok); toast(ok ? `Mit ${SOURCE_LABEL.health} verbunden` : 'Zugriff nicht erteilt', undefined, 5000); })} data-testid="health-link"><Icon name="steps" /> Mit {SOURCE_LABEL.health} verbinden</button>
              </>
            )}
            {healthErr && (
              <div className="banner warn mt" style={{ marginBottom: 0 }} role="alert" data-testid="health-denied">
                <Icon name="alert" />
                <div className="grow small">{isIOS ? IOS_HELP : ANDROID_HELP}</div>
              </div>
            )}
          </div>
        ) : (
          <div className="banner" style={{ marginBottom: 0 }}>
            <Icon name="info" />
            <div className="grow small">Im Browser darf LiftRank den Schrittzähler deines Handys nicht auslesen. In der App-Store-Version kommen die Schritte automatisch aus Apple Health. Bis dahin: live mitzählen oder den Wert aus der Health-App eintragen.</div>
          </div>
        )}
        {!s.steps.healthLinked && <LiveCounter />}
        <div className="row" style={{ gap: 8, alignItems: 'flex-end' }}>
          <div className="field grow" style={{ margin: 0 }}>
            <span>Schritte heute eintragen</span>
            <NumberField value={manual} step={500} min={0} max={100000} onChange={setManual} ariaLabel="Schritte heute" placeholder={fmtInt(steps)} />
          </div>
          <button className="btn" style={{ marginBottom: 2 }} disabled={manual == null} onClick={() => { recordSteps(today, manual!, 'manual'); setManual(null); toast('Schritte gespeichert'); }} data-testid="steps-save">Speichern</button>
        </div>
      </div>
    </Sheet>
  );
}

type MotionPerm = { requestPermission?: () => Promise<'granted' | 'denied'> };

/** Zählt per Bewegungssensor, solange LiftRank offen ist; hält den Bildschirm wach. */
function LiveCounter() {
  const [on, setOn] = useState(false);
  const [count, setCount] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const pending = useRef(0);
  const supported = typeof window !== 'undefined' && 'DeviceMotionEvent' in window;
  useEffect(() => {
    if (!on) return;
    const det = new StepDetector();
    let lock: { release: () => Promise<void> } | null = null;
    (navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request('screen').then((l) => (lock = l)).catch(() => undefined);
    let gotData = false;
    const onMotion = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (!a || a.x == null || a.y == null || a.z == null) return;
      gotData = true;
      const n = det.push(e.timeStamp / 1000, a.x, a.y, a.z);
      if (n) {
        pending.current += n;
        setCount((c) => c + n);
      }
    };
    window.addEventListener('devicemotion', onMotion);
    const flush = setInterval(() => {
      if (pending.current) {
        recordSteps(todayStr(), pending.current, 'live');
        pending.current = 0;
      }
    }, 3000);
    const check = setTimeout(() => !gotData && setErr('Kein Bewegungssensor gefunden. Am Computer gibt es keinen – nutze dein Handy.'), 2500);
    return () => {
      window.removeEventListener('devicemotion', onMotion);
      clearInterval(flush);
      clearTimeout(check);
      if (pending.current) recordSteps(todayStr(), pending.current, 'live');
      pending.current = 0;
      lock?.release().catch(() => undefined);
    };
  }, [on]);
  if (!supported) return null;
  const start = async () => {
    setErr(null);
    const DM = (window as unknown as { DeviceMotionEvent: MotionPerm }).DeviceMotionEvent;
    if (typeof DM.requestPermission === 'function') {
      try {
        if ((await DM.requestPermission()) !== 'granted') return setErr('Bewegungssensor nicht erlaubt. Auf dem iPhone beim nächsten Versuch „Erlauben“ tippen.');
      } catch {
        return setErr('Bewegungssensor nicht verfügbar.');
      }
    }
    setCount(0);
    setOn(true);
    haptic('success');
  };
  return (
    <div className="card" style={{ margin: 0 }}>
      <div className="spread">
        <div className="small">
          <b>Live zählen</b>
          <div className="tiny muted">{on ? 'Zählt, solange LiftRank offen ist. Handy in die Hand oder Hosentasche.' : 'Für Spaziergänge: Zählt mit dem Bewegungssensor, solange die App offen ist.'}</div>
        </div>
        {on ? (
          <button className="btn sm" onClick={() => { setOn(false); toast(`${fmtInt(count)} Schritte gespeichert`); }} data-testid="live-stop">Stopp · {fmtInt(count)}</button>
        ) : (
          <button className="btn sm primary" onClick={start} data-testid="live-start"><Icon name="play" /> Start</button>
        )}
      </div>
      {on && <div className="live-pulse" aria-live="polite"><span /> <b className="num">{fmtInt(count)}</b> Schritte gezählt</div>}
      {err && <div className="tiny" style={{ color: 'var(--warn)', marginTop: 8 }}>{err}</div>}
    </div>
  );
}

