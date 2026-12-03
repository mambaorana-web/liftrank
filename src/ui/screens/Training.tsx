import { useMemo, useState, type ReactNode } from 'react';
import {
  activeWorkout, discardWorkout, finishWorkout, getState, lastSetsFor, newSet, setRest, templateFromWorkout, updateWorkout, useAppState,
} from '../../app/store';
import { rankCtx, useOverview } from '../../app/hooks';
import type { Exercise, SetType, Workout, WorkoutExercise, WorkoutSet } from '../../data/types';
import { computeOverview } from '../../ranking/engine';
import { bodyweightAt } from '../../ranking/engine';
import { isRankable, sessionsFor, setE1rm, weekStreak } from '../../ranking/progress';
import { tierFor } from '../../ranking/tiers';
import { fmtClock, fmtDate, fmtDuration, fmtKg, parseNum, roundTo } from '../format';
import { Icon } from '../icons';
import { AnimatedNumber, Empty, haptic, NumberField, Sheet, Switch, toast, useNow } from '../components/kit';
import { RankBadge } from '../components/RankBadge';
import { Confetti } from '../components/Confetti';
import { navigate } from '../../app/router';
import { PlanSection } from './Plans';
import { CoinPill, openReward } from '../components/Coins';
import { ActiveWidgets } from '../components/Widgets';
import { claimStatus } from '../../rewards/schedule';
import { todayStr } from '../format';

const TYPE_LABEL: Record<SetType, string> = { warmup: 'Aufwärmen', work: 'Arbeitssatz', drop: 'Drop-Set', failure: 'Bis Versagen' };

export function TrainingScreen() {
  const s = useAppState();
  const active = activeWorkout(s);
  const [summary, setSummary] = useState<SummaryData | null>(null);
  return (
    <>
      {active ? <ActiveWorkout w={active} onFinished={setSummary} /> : <TrainingHome />}
      {summary && <SummarySheet data={summary} onClose={() => setSummary(null)} />}
    </>
  );
}

// ======================================================================== Startseite
function TrainingHome() {
  const s = useAppState();
  const ov = useOverview();
  const done = s.workouts.filter((w) => !w.deletedAt && w.endedAt);
  const last = done[0];
  const streak = weekStreak(s.workouts, s.profile.streakTarget);
  const weekStart = (() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.getTime();
  })();
  const thisWeek = done.filter((w) => w.startedAt >= weekStart).length;
  const backupDue = done.length >= 3 && (!s.profile.lastBackupAt || Date.now() - s.profile.lastBackupAt > 14 * 86_400_000);
  const hour = new Date().getHours();
  const greet = hour < 11 ? 'Guten Morgen' : hour < 18 ? 'Bereit für heute?' : 'Guten Abend';


  return (
    <div className="screen">
      <div className="header">
        <div>
          <div className="sub">{fmtDate(Date.now())}</div>
          <h1>{greet}</h1>
        </div>
        <CoinPill />
      </div>

      {claimStatus(s.wallet, todayStr()) === 'available' && (
        <button className="banner press" style={{ width: '100%', textAlign: 'left' }} onClick={openReward}>
          <Icon name="spark" />
          <div className="grow"><b>Tagesbelohnung wartet</b><div className="small muted">Hol dir deine Coins für heute ab.</div></div>
          <Icon name="chevron" className="chev" />
        </button>
      )}

      <ActiveWidgets />

      {backupDue && (
        <div className="banner warn">
          <Icon name="alert" />
          <div className="grow">
            <b>Zeit für ein Backup</b>
            <div className="small muted">Deine Daten liegen nur auf diesem Gerät. Ein Backup dauert 5 Sekunden.</div>
          </div>
          <button className="btn sm" onClick={() => navigate('profil')}>Backup</button>
        </div>
      )}

      <PlanSection />

      <div className="grid3 mt">
        <div className="kpi">
          <div className="v">{thisWeek}</div>
          <div className="l">diese Woche</div>
        </div>
        <div className="kpi">
          <div className="v row" style={{ gap: 4 }}>
            {streak}
            <Icon name="flame" size={18} className={streak ? '' : 'faint'} />
          </div>
          <div className="l">Wochen-Streak</div>
        </div>
        <button className="kpi press" style={{ textAlign: 'left' }} onClick={() => navigate('ranking')}>
          <div className="v row" style={{ gap: 6 }}>
            {ov.overall ? <RankBadge elo={ov.overall.elo} size={22} /> : null}
            {ov.overall ? ov.overall.elo : '–'}
          </div>
          <div className="l">Gesamt-Elo</div>
        </button>
      </div>

      <div className="section-title">Letztes Training</div>
      {last ? (
        <button className="card press" style={{ width: '100%', textAlign: 'left' }} onClick={() => navigate('verlauf')}>
          <div className="spread">
            <div>
              <div style={{ fontWeight: 700 }}>{last.name}</div>
              <div className="muted small">
                {fmtDate(last.startedAt)} · {fmtDuration((last.endedAt ?? last.startedAt) - last.startedAt)} · {last.exercises.length} Übungen
              </div>
            </div>
            <Icon name="chevron" className="chev" />
          </div>
        </button>
      ) : (
        <div className="card">
          <Empty icon="spark" title="Dein erstes Training wartet">
            Starte die Vorlage, trag deine Sätze ein – nach dem Beenden bekommst du deine ersten Ränge.
          </Empty>
        </div>
      )}
    </div>
  );
}

// ======================================================================== Aktives Training
function ActiveWorkout({ w, onFinished }: { w: Workout; onFinished: (d: SummaryData) => void }) {
  const s = useAppState();
  const now = useNow(1000);
  const [picker, setPicker] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);

  const finish = () => {
    const before = computeOverview(rankCtx(getState()));
    const result = finishWorkout(w.id);
    setConfirmEnd(false);
    if (!result) {
      toast('Training verworfen – keine Sätze abgehakt.');
      return;
    }
    haptic('success');
    const after = computeOverview(rankCtx(getState()));
    onFinished(buildSummary(result, before, after));
  };

  const openSets = w.exercises.some((we) => we.sets.some((x) => !x.done && (x.weight != null || x.reps != null)));

  return (
    <div className="screen">
      <div className="wo-head">
        <div className="spread">
          <div>
            <div className="muted small" style={{ fontWeight: 650 }}>{w.name}</div>
            <div className="clock num">{fmtClock(now - w.startedAt)}</div>
          </div>
          <div className="row">
            <button className="btn primary sm" onClick={() => setConfirmEnd(true)} data-testid="finish">
              Beenden
            </button>
          </div>
        </div>
      </div>

      {w.exercises.length === 0 && (
        <div className="card">
          <Empty icon="plus" title="Leeres Training">Füge deine erste Übung hinzu.</Empty>
        </div>
      )}
      {w.exercises.map((we, i) => (
        <ExerciseCard key={we.id} w={w} we={we} index={i} total={w.exercises.length} restSeconds={s.profile.restSeconds} />
      ))}

      <button className="btn block" onClick={() => setPicker(true)}>
        <Icon name="plus" /> Übung hinzufügen
      </button>

      <ExercisePicker
        open={picker}
        onClose={() => setPicker(false)}
        onPick={(ex) => {
          updateWorkout(w.id, (d) => d.exercises.push({ id: crypto.randomUUID?.() ?? String(Date.now()), exerciseId: ex.id, sets: [newSet('work'), newSet('work'), newSet('work')] }));
          setPicker(false);
        }}
      />

      <Sheet open={confirmEnd} onClose={() => setConfirmEnd(false)} title="Training beenden?">
        <p className="muted">
          {openSets ? 'Es gibt eingetragene, aber nicht abgehakte Sätze. Nicht abgehakte Sätze werden nicht gespeichert.' : 'Nur abgehakte Sätze werden gespeichert. Danach siehst du deine neuen Ränge.'}
        </p>
        <button className="btn primary block" onClick={finish} data-testid="confirm-finish">
          <Icon name="check" /> Beenden & speichern
        </button>
        <button
          className="btn danger block mt"
          onClick={() => {
            setConfirmEnd(false);
            discardWorkout(w.id);
            toast('Training verworfen');
          }}
        >
          Training verwerfen
        </button>
      </Sheet>
    </div>
  );
}

function setLabel(we: WorkoutExercise, i: number): string {
  const s = we.sets[i];
  if (s.type === 'warmup') return 'A';
  if (s.type === 'drop') return 'D';
  if (s.type === 'failure') return 'V';
  return String(we.sets.slice(0, i + 1).filter((x) => x.type !== 'warmup').length);
}

function placeholderFor(we: WorkoutExercise, i: number, prev: WorkoutSet[]): { weight: number | null; reps: number | null } {
  const set = we.sets[i];
  const sameType = (x: WorkoutSet) => (set.type === 'warmup' ? x.type === 'warmup' : x.type !== 'warmup');
  const k = we.sets.slice(0, i).filter(sameType).length;
  const p = prev.filter(sameType)[k];
  if (p && p.weight != null) return { weight: p.weight, reps: p.reps };
  for (let j = i - 1; j >= 0; j--) {
    const x = we.sets[j];
    if (sameType(x) && x.weight != null) return { weight: x.weight, reps: x.reps };
  }
  return { weight: null, reps: null };
}

function ExerciseCard({ w, we, index, total, restSeconds }: { w: Workout; we: WorkoutExercise; index: number; total: number; restSeconds: number }) {
  const s = useAppState();
  const ex = s.exercises.find((e) => e.id === we.exerciseId);
  const eq = ex?.equipmentId ? s.equipment[ex.equipmentId] : undefined;
  const prev = useMemo(() => lastSetsFor(we.exerciseId, w.id), [we.exerciseId, w.id, s.workouts.length]);
  const prevBest = useMemo(() => {
    if (!ex) return null;
    const ss = sessionsFor(ex, eq, s.workouts, s.bodyweights, s.profile.bodyweightKg);
    return ss.reduce<number | null>((m, x) => (x.bestE1rm != null && (m == null || x.bestE1rm > m) ? x.bestE1rm : m), null);
  }, [ex, eq, s.workouts, s.bodyweights, s.profile.bodyweightKg]);
  const [setSheet, setSetSheet] = useState<number | null>(null);
  const [menu, setMenu] = useState(false);
  const [shake, setShake] = useState<number | null>(null);
  if (!ex) return null;
  const bw = bodyweightAt(s.bodyweights, s.profile.bodyweightKg, Date.now()).kg;

  const patchSet = (i: number, patch: Partial<WorkoutSet>) =>
    updateWorkout(w.id, (d) => {
      const x = d.exercises.find((e) => e.id === we.id)!;
      x.sets[i] = { ...x.sets[i], ...patch };
    });

  const toggle = (i: number) => {
    const set = we.sets[i];
    if (set.done) {
      patchSet(i, { done: false, doneAt: undefined });
      return;
    }
    const ph = placeholderFor(we, i, prev);
    const weight = set.weight ?? ph.weight;
    const reps = set.reps ?? ph.reps;
    if (weight == null || reps == null || reps <= 0) {
      setShake(i);
      setTimeout(() => setShake(null), 450);
      haptic('warn');
      toast('Gewicht und Wiederholungen eintragen');
      return;
    }
    patchSet(i, { weight, reps, done: true, doneAt: Date.now() });
    haptic('success');
    setRest({ endsAt: Date.now() + restSeconds * 1000, duration: restSeconds });
  };

  const suggestWarmups = () => {
    const firstWork = we.sets.find((x) => x.type !== 'warmup');
    const idx = firstWork ? we.sets.indexOf(firstWork) : -1;
    const base = firstWork?.weight ?? (idx >= 0 ? placeholderFor(we, idx, prev).weight : null);
    if (!base) {
      toast('Trag zuerst das Gewicht des ersten Arbeitssatzes ein.');
      return;
    }
    updateWorkout(w.id, (d) => {
      const x = d.exercises.find((e) => e.id === we.id)!;
      const n = Math.max(2, x.sets.filter((y) => y.type === 'warmup' && !y.done).length);
      const pct = n >= 3 ? [0.4, 0.6, 0.8] : [0.5, 0.75];
      const reps = n >= 3 ? [10, 6, 3] : [8, 4];
      const warm = pct.map((p, k) => ({ ...newSet('warmup'), weight: Math.max(0, roundTo(base * p, ex.step)), reps: reps[k] }));
      x.sets = [...x.sets.filter((y) => y.type === 'warmup' && y.done), ...warm, ...x.sets.filter((y) => y.type !== 'warmup')];
    });
    setMenu(false);
    toast('Aufwärmsätze vorgeschlagen');
  };

  const move = (dir: -1 | 1) =>
    updateWorkout(w.id, (d) => {
      const j = index + dir;
      if (j < 0 || j >= d.exercises.length) return;
      [d.exercises[index], d.exercises[j]] = [d.exercises[j], d.exercises[index]];
    });

  const sheetSet = setSheet != null ? we.sets[setSheet] : null;

  return (
    <div className="ex-card" data-testid={`ex-${ex.id}`}>
      <div className="ex-top">
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="ex-name">{ex.name}</div>
          <div className="hint">{ex.inputHint}</div>
        </div>
        <button className="icon-btn" onClick={() => setMenu(true)} aria-label="Übungsmenü">
          <Icon name="more" />
        </button>
      </div>
      <div className="sets-head">
        <span className="center">Satz</span>
        <span className="center">Vorher</span>
        <span className="center">kg</span>
        <span className="center">Wdh.</span>
        <span />
      </div>
      {we.sets.map((set, i) => {
        const ph = placeholderFor(we, i, prev);
        const p = prev.filter((x) => (set.type === 'warmup' ? x.type === 'warmup' : x.type !== 'warmup'))[we.sets.slice(0, i).filter((x) => (set.type === 'warmup' ? x.type === 'warmup' : x.type !== 'warmup')).length];
        const e = set.done && isRankable(set) ? setE1rm(ex, eq, set, bw) : null;
        const isPr = e != null && (prevBest == null ? false : e > prevBest + 0.01);
        return (
          <div key={set.id} className={'set-row' + (set.done ? ' done' : '')} style={shake === i ? { animation: 'shake .4s' } : undefined}>
            <button className={'set-type ' + set.type} onClick={() => setSetSheet(i)} aria-label={`Satz ${i + 1}: ${TYPE_LABEL[set.type]}`}>
              {setLabel(we, i)}
              {set.singleArm ? '¹' : ''}
            </button>
            <div className="prev">{isPr ? <span className="pr-flash">PR ↑</span> : p && p.weight != null ? `${fmtKg(p.weight)}×${p.reps}` : '–'}</div>
            <input
              className="cell-input num"
              inputMode="decimal"
              aria-label="Gewicht"
              placeholder={ph.weight != null ? fmtKg(ph.weight) : 'kg'}
              value={set.weight == null ? '' : String(set.weight).replace('.', ',')}
              onChange={(ev) => patchSet(i, { weight: parseNum(ev.target.value.replace(/[^0-9.,]/g, '')) })}
              onFocus={(ev) => ev.target.select()}
            />
            <input
              className="cell-input num"
              inputMode="numeric"
              aria-label="Wiederholungen"
              placeholder={ph.reps != null ? String(ph.reps) : 'Wdh'}
              value={set.reps == null ? '' : String(set.reps)}
              onChange={(ev) => {
                const n = parseInt(ev.target.value.replace(/\D/g, ''), 10);
                patchSet(i, { reps: Number.isFinite(n) ? n : null });
              }}
              onFocus={(ev) => ev.target.select()}
            />
            <button className={'check-btn' + (set.done ? ' on' : '')} onClick={() => toggle(i)} aria-label={set.done ? 'Satz zurücksetzen' : 'Satz abhaken'} data-testid="check">
              <Icon name="check" stroke={2.8} />
            </button>
          </div>
        );
      })}
      <div className="ex-actions">
        <button className="btn sm" onClick={() => updateWorkout(w.id, (d) => d.exercises.find((e) => e.id === we.id)!.sets.push(newSet('work')))}>
          <Icon name="plus" /> Satz
        </button>
        <button
          className="btn sm ghost"
          onClick={() =>
            updateWorkout(w.id, (d) => {
              const x = d.exercises.find((e) => e.id === we.id)!;
              const lastWarm = x.sets.map((y) => y.type).lastIndexOf('warmup');
              x.sets.splice(lastWarm + 1, 0, newSet('warmup'));
            })
          }
        >
          <Icon name="plus" /> Aufwärmen
        </button>
      </div>

      <Sheet open={setSheet != null && !!sheetSet} onClose={() => setSetSheet(null)} title={sheetSet ? `Satz ${setLabel(we, setSheet!)} · ${ex.name}` : ''}>
        {sheetSet && setSheet != null && (
          <div className="stack">
            <div className="grid2">
              {(['warmup', 'work', 'drop', 'failure'] as SetType[]).map((t) => (
                <button key={t} className={'opt' + (sheetSet.type === t ? ' on' : '')} onClick={() => patchSet(setSheet, { type: t })}>
                  <span className="radio" />
                  {TYPE_LABEL[t]}
                </button>
              ))}
            </div>
            <div className="field">
              <span>Gewicht (kg)</span>
              <NumberField value={sheetSet.weight} step={ex.step} min={0} onChange={(v) => patchSet(setSheet, { weight: v })} ariaLabel="Gewicht im Satz" />
            </div>
            <div className="field">
              <span>Wiederholungen</span>
              <NumberField value={sheetSet.reps} step={1} min={0} onChange={(v) => patchSet(setSheet, { reps: v == null ? null : Math.round(v) })} ariaLabel="Wiederholungen im Satz" />
            </div>
            <div className="field">
              <span>RIR – Wiederholungen im Tank (optional)</span>
              <NumberField value={sheetSet.rir ?? null} step={1} min={0} max={10} onChange={(v) => patchSet(setSheet, { rir: v })} ariaLabel="RIR" />
            </div>
            {!ex.unilateral && (
              <Switch on={!!sheetSet.singleArm} onChange={(v) => patchSet(setSheet, { singleArm: v })} label="Einarmig ausgeführt" desc="Wird gespeichert, zählt aber nicht fürs Ranking." />
            )}
            {sheetSet.type === 'warmup' && <div className="muted small">Aufwärmsätze zählen nie fürs Ranking.</div>}
            <button
              className="btn danger block"
              onClick={() => {
                updateWorkout(w.id, (d) => d.exercises.find((e) => e.id === we.id)!.sets.splice(setSheet, 1));
                setSetSheet(null);
              }}
            >
              <Icon name="trash" /> Satz löschen
            </button>
          </div>
        )}
      </Sheet>

      <Sheet open={menu} onClose={() => setMenu(false)} title={ex.name}>
        <div className="stack">
          {ex.howTo && <div className="muted small">{ex.howTo}</div>}
          <button className="btn block" onClick={suggestWarmups}>
            <Icon name="flame" /> Aufwärmsätze vorschlagen
          </button>
          <div className="grid2">
            <button className="btn" disabled={index === 0} onClick={() => move(-1)}>
              <Icon name="up" /> Nach oben
            </button>
            <button className="btn" disabled={index === total - 1} onClick={() => move(1)}>
              <Icon name="down" /> Nach unten
            </button>
          </div>
          <Field2 label="Notiz">
            <textarea className="input" value={we.note ?? ''} onChange={(e) => updateWorkout(w.id, (d) => (d.exercises.find((x) => x.id === we.id)!.note = e.target.value))} placeholder="z. B. Sitzhöhe 4" />
          </Field2>
          <button
            className="btn danger block"
            onClick={() => {
              updateWorkout(w.id, (d) => (d.exercises = d.exercises.filter((x) => x.id !== we.id)));
              setMenu(false);
            }}
          >
            <Icon name="trash" /> Aus diesem Training entfernen
          </button>
        </div>
      </Sheet>
    </div>
  );
}

function Field2({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

// ======================================================================== Übungsauswahl
export function ExercisePicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (e: Exercise) => void }) {
  const s = useAppState();
  const [q, setQ] = useState('');
  const list = s.exercises.filter((e) => !e.deletedAt && !e.archived && e.name.toLowerCase().includes(q.toLowerCase()));
  const groups: [string, Exercise[]][] = [
    ['Mein Gym', list.filter((e) => e.section === 'mein-gym')],
    ['Weitere Übungen', list.filter((e) => e.section !== 'mein-gym')],
  ];
  return (
    <Sheet open={open} onClose={onClose} title="Übung hinzufügen">
      <input className="input" placeholder="Suchen …" value={q} onChange={(e) => setQ(e.target.value)} />
      {groups.map(([title, items]) =>
        items.length ? (
          <div key={title}>
            <div className="section-title">{title}</div>
            <div className="card flush list">
              {items.map((e) => (
                <button key={e.id} className="list-item" onClick={() => onPick(e)}>
                  <div className="grow">
                    <div className="title">{e.name}</div>
                    <div className="meta">{e.equipmentId ? s.equipment[e.equipmentId]?.brand + ' · ' : ''}{e.inputHint}</div>
                  </div>
                  <Icon name="plus" className="chev" />
                </button>
              ))}
            </div>
          </div>
        ) : null,
      )}
    </Sheet>
  );
}

// ======================================================================== Zusammenfassung
interface SummaryData {
  workout: Workout;
  duration: number;
  volume: number;
  sets: number;
  changes: { exerciseId: string; name: string; before: number | null; after: number; tierUp: boolean; label: string }[];
  rankUps: { name: string; label: string; elo: number }[];
  overallBefore: number | null;
  overallAfter: number | null;
}

function buildSummary(w: Workout, before: ReturnType<typeof computeOverview>, after: ReturnType<typeof computeOverview>): SummaryData {
  const s = getState();
  let volume = 0;
  let sets = 0;
  for (const we of w.exercises) for (const x of we.sets) if (x.type !== 'warmup' && x.weight != null && x.reps != null) { volume += x.weight * x.reps; sets++; }
  const changes: SummaryData['changes'] = [];
  const rankUps: SummaryData['rankUps'] = [];
  for (const we of w.exercises) {
    const a = after.exercises[we.exerciseId];
    if (!a || changes.some((c) => c.exerciseId === we.exerciseId)) continue;
    const b = before.exercises[we.exerciseId];
    const name = s.exercises.find((e) => e.id === we.exerciseId)?.name ?? '';
    const tierUp = !b || a.tier.index > b.tier.index;
    changes.push({ exerciseId: we.exerciseId, name, before: b?.elo ?? null, after: a.elo, tierUp: !!b && a.tier.index > b.tier.index, label: a.tier.label });
    if (tierUp && (!b || a.elo > b.elo)) rankUps.push({ name, label: a.tier.label, elo: a.elo });
  }
  return { workout: w, duration: (w.endedAt ?? Date.now()) - w.startedAt, volume, sets, changes, rankUps, overallBefore: before.overall?.elo ?? null, overallAfter: after.overall?.elo ?? null };
}

function SummarySheet({ data, onClose }: { data: SummaryData; onClose: () => void }) {
  const s = useAppState();
  const [celebrate, setCelebrate] = useState(s.profile.celebrateRankUps && data.rankUps.length > 0);
  const top = data.rankUps.sort((a, b) => b.elo - a.elo)[0];
  return (
    <>
      <Sheet open={!celebrate} onClose={onClose} title="Starkes Training">
        <div className="grid3">
          <div className="kpi"><div className="v">{fmtDuration(data.duration)}</div><div className="l">Dauer</div></div>
          <div className="kpi"><div className="v">{data.sets}</div><div className="l">Arbeitssätze</div></div>
          <div className="kpi"><div className="v">{fmtKg(data.volume / 1000, 1)} t</div><div className="l">Volumen</div></div>
        </div>
        {data.overallAfter != null && (
          <div className="card mt spread">
            <div className="row">
              <RankBadge elo={data.overallAfter} size={40} />
              <div>
                <div className="muted small">Gesamt-Elo</div>
                <div style={{ fontWeight: 800, fontSize: 22 }}>
                  <AnimatedNumber value={data.overallAfter} />
                </div>
              </div>
            </div>
            {data.overallBefore != null && data.overallAfter !== data.overallBefore && (
              <span className={'chip ' + (data.overallAfter > data.overallBefore ? 'accent' : 'niedrig')}>
                {data.overallAfter > data.overallBefore ? '+' : ''}
                {data.overallAfter - data.overallBefore}
              </span>
            )}
          </div>
        )}
        <div className="section-title">Ränge</div>
        <div className="card flush list">
          {data.changes.length === 0 && <div className="list-item muted">Für diese Übungen gibt es noch keine Vergleichsdaten.</div>}
          {data.changes.map((c) => (
            <div key={c.exerciseId} className="list-item">
              <RankBadge elo={c.after} size={34} />
              <div className="grow">
                <div className="title">{c.name}</div>
                <div className="meta">{c.label}{c.before == null ? ' · neu' : ''}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontWeight: 800 }}>{c.after}</div>
                {c.before != null && c.before !== c.after && (
                  <div className="small" style={{ color: c.after > c.before ? 'var(--accent)' : 'var(--danger)', fontWeight: 700 }}>
                    {c.after > c.before ? '+' : ''}
                    {c.after - c.before}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
        {!data.workout.templateId && <SaveAsPlan workoutId={data.workout.id} />}
        <button className="btn primary block mt2" onClick={onClose}>Fertig</button>
        <button className="btn ghost block mt" onClick={() => { onClose(); navigate('ranking'); }}>Zum Ranking</button>
      </Sheet>
      {celebrate && top && (
        <div className="celebrate" onClick={() => setCelebrate(false)} role="dialog" aria-label="Rang-Aufstieg" style={{ ['--ray' as string]: tierFor(top.elo).tier.glow + '30' }}>
          <div className="rays" />
          <div className="bars" />
          <Confetti colors={[cssVar('--gold-1'), cssVar('--gold-2'), cssVar('--gold'), tierFor(top.elo).tier.color, tierFor(top.elo).tier.glow]} />
          <div className="big">
            <RankBadge elo={top.elo} size={168} glow halo />
          </div>
          <div className="eyebrow">Du bist aufgestiegen</div>
          <h2 className="gold-text">{top.label}</h2>
          <div className="who">{top.name}{data.rankUps.length > 1 ? ` und ${data.rankUps.length - 1} weitere` : ''} · {top.elo} Elo</div>
          <button className="btn primary mt2" onClick={() => setCelebrate(false)}>Weiter</button>
        </div>
      )}
    </>
  );
}

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#e1c27f';
}

function SaveAsPlan({ workoutId }: { workoutId: string }) {
  const [name, setName] = useState('');
  const [saved, setSaved] = useState(false);
  if (saved) return <div className="banner mt2" style={{ marginBottom: 0 }}><Icon name="check" /><div className="grow small">Als Trainingsplan gespeichert.</div></div>;
  return (
    <div className="card mt2">
      <div style={{ fontWeight: 650 }}>Als Trainingsplan speichern</div>
      <div className="muted small">Übungen, Reihenfolge und Satzanzahl werden übernommen.</div>
      <div className="row mt">
        <input className="input" placeholder="Name, z. B. Push" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
        <button
          className="btn"
          onClick={() => {
            if (!name.trim()) return toast('Gib dem Plan einen Namen');
            templateFromWorkout(workoutId, name.trim());
            setSaved(true);
          }}
        >
          Speichern
        </button>
      </div>
    </div>
  );
}
