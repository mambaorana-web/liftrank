import { useMemo } from 'react';
import { rankCtx, useOverview } from '../../app/hooks';
import { updateEquipment, updateExercise, useAppState } from '../../app/store';
import type { Exercise } from '../../data/types';
import { eloHistory } from '../../ranking/engine';
import { weightFor1RM } from '../../ranking/e1rm';
import { effectiveLoad, enteredWeightFor } from '../../ranking/load';
import { recordsFor, sessionsFor } from '../../ranking/progress';
import { hasStandard, standardInfo } from '../../ranking/standards';
import { TIERS } from '../../ranking/tiers';
import { fmtEta, forecastNext } from '../../ranking/forecast';
import { fmtDate, fmtKg, fmtPct } from '../format';
import { Icon } from '../icons';
import { ConfidenceChip, NumberField, Segmented, Sheet, toast } from '../components/kit';
import { LineChart } from '../components/LineChart';
import { RankBadge } from '../components/RankBadge';

export function groupLabel(mode: 'age' | 'all', ageGroup: number): string {
  return mode === 'age' ? `trainierenden ${ageGroup}-Jährigen` : 'trainierenden Männer';
}

export function ExerciseDetail({ exerciseId, onClose }: { exerciseId: string | null; onClose: () => void }) {
  const s = useAppState();
  const ov = useOverview();
  const ex = s.exercises.find((e) => e.id === exerciseId);
  const eq = ex?.equipmentId ? s.equipment[ex.equipmentId] : undefined;
  const sessions = useMemo(() => (ex ? sessionsFor(ex, eq, s.workouts, s.bodyweights, s.profile.bodyweightKg) : []), [ex, eq, s.workouts, s.bodyweights, s.profile.bodyweightKg]);
  const rec = useMemo(() => (ex ? recordsFor(sessions, s.workouts, ex.id) : null), [sessions, s.workouts, ex]);
  const eloHist = useMemo(() => (ex ? eloHistory(rankCtx(s), { kind: 'exercise', id: ex.id }) : []), [ex, s.workouts, s.profile.comparisonMode, s.equipment, s.bodyweights]);
  if (!ex) return null;
  const r = ov.exercises[ex.id];
  const fc = r?.next ? forecastNext(sessions.filter((x) => x.bestE1rm != null).map((x) => ({ date: x.date, e1rm: x.bestE1rm! })), r.next.delta) : null;
  const info = ex.standardsKey ? standardInfo(ex.standardsKey) : undefined;
  const lastReps = r?.best.reps && r.best.reps <= 12 ? r.best.reps : 8;
  const unitNote = ex.loadType === 'smithPlates' ? ' (Scheiben, ohne Stange)' : '';
  // Beispiel-Satz für die nächste Stufe – im Last-Raum gerechnet (wichtig bei Stangengewicht/Kalibrierung)
  const exampleWeight = (() => {
    if (!r?.next) return null;
    const bw = r.best.bodyweight;
    const targetLoad = effectiveLoad(ex, eq, r.next.target1RM, bw);
    if (targetLoad == null) return null;
    const w = enteredWeightFor(ex, eq, weightFor1RM(targetLoad, lastReps), bw);
    return Math.max(0, Math.ceil(w / ex.step - 1e-9) * ex.step);
  })();

  return (
    <Sheet open={!!exerciseId} onClose={onClose} title={ex.name} wide>
      <div className="muted small" style={{ marginTop: -8, marginBottom: 14 }}>
        {eq ? `${eq.brand}${eq.model ? ' · ' + eq.model : ''}` : ex.category === 'dumbbell' ? 'Kurzhanteln' : 'Freie Übung'}
      </div>

      {r ? (
        <div className="card glow" style={{ ['--glow' as string]: r.tier.tier.glow + '33' }}>
          <div className="hero" style={{ ['--tier' as string]: r.tier.tier.glow }}>
            <RankBadge info={r.tier} size={80} glow halo />
            <div style={{ flex: 1 }}>
              <div className="elo num">{r.elo}</div>
              <div className="row wrap" style={{ gap: 8, marginTop: 4 }}>
                <span className="tier-name" style={{ color: r.tier.tier.glow, marginTop: 0 }}>{r.tier.label}</span>
                <ConfidenceChip c={r.confidence} />
              </div>
            </div>
          </div>
          {!r.scaleOnly && (
            <div className="mt small muted">
              Stärker als <b style={{ color: 'var(--text)' }}>{fmtPct(r.percentile)} %</b> der {groupLabel(s.profile.comparisonMode, s.profile.ageGroup)} mit {fmtKg(r.best.bodyweight)} kg Körpergewicht.
            </div>
          )}
          {r.cap && (
            <div className="mt small muted">
              2000 Elo = <b style={{ color: 'var(--gold-2)' }}>{fmtKg(r.cap.weight)} kg × {r.cap.reps}</b>{unitNote}
            </div>
          )}
          <div className="mt small">
            Bester Satz (3 Wochen): <b>{fmtKg(r.best.weight)} kg × {r.best.reps}</b> · geschätztes 1RM <b>{fmtKg(r.best.e1rm)} kg</b>{unitNote} · {fmtDate(r.best.date, false)}
          </div>
          {r.next && (
            <div className="banner mt" style={{ marginBottom: 0 }}>
              <Icon name="up" />
              <div className="grow small">
                <b>{r.next.label}</b> ab einem 1RM von {fmtKg(r.next.target1RM)} kg{unitNote} – noch <b>+{fmtKg(r.next.delta)} kg</b>.
                {exampleWeight != null && <div className="muted">Zum Beispiel {fmtKg(exampleWeight)} kg × {lastReps}.</div>}
                {fc && (
                  <div className="mt" data-testid="forecast" style={{ marginTop: 8 }}>
                    {fc.kind === 'eta' && <>Prognose: Bei deinem Tempo (<b>+{fmtKg(fc.perWeek, 1)} kg pro Woche</b>) schaffst du {r.next.label} <b>{fmtEta(fc.weeks)}</b> – etwa am {fmtDate(fc.date, false)}.</>}
                    {fc.kind === 'slow' && <span className="muted">Prognose: Gerade kein klarer Aufwärtstrend. Mehr Gewicht oder eine Wiederholung mehr bringt dich wieder nach vorn.</span>}
                    {fc.kind === 'notEnough' && <span className="muted">Prognose: Ab 3 Trainings über mindestens 10 Tage siehst du hier, wann du {r.next.label} erreichst.</span>}
                  </div>
                )}
              </div>
            </div>
          )}
          {r.maxedOut && <div className="banner warn mt" style={{ marginBottom: 0 }}><Icon name="alert" /><div className="grow small">Gerät ausgereizt – Ranking über Wiederholungen begrenzt (max. 15 Wdh. zählen).</div></div>}
          {r.allTimeElo > r.elo && <div className="muted small mt">Allzeit-Bestwert: {r.allTimeElo} Elo</div>}
          {r.reasons.length > 0 && (
            <details className="mt small">
              <summary className="muted" style={{ cursor: 'pointer' }}>Warum „{r.confidence === 'hoch' ? 'Sicher' : r.confidence === 'mittel' ? 'Schätzung' : 'Grob'}“?</summary>
              <ul className="muted" style={{ paddingLeft: 18, margin: '8px 0 0' }}>
                {r.reasons.map((x) => <li key={x}>{x}</li>)}
              </ul>
            </details>
          )}
        </div>
      ) : (
        <div className="card">
          <div className="row">
            <RankBadge unranked size={52} />
            <div className="small muted">
              {hasStandard(ex.standardsKey)
                ? 'Noch kein Rang. Hake einen Arbeitssatz (max. 15 Wdh.) ab und beende das Training.'
                : 'Für diese Übung gibt es noch keine Vergleichsdaten – Fortschritt wird trotzdem getrackt.'}
            </div>
          </div>
        </div>
      )}

      <div className="section-title">Elo-Verlauf</div>
      <div className="card">
        <LineChart
          series={[{ points: eloHist.map((p) => ({ x: p.date, y: p.elo })), color: r?.tier.tier.color ?? 'var(--accent)', area: true }]}
          bands={TIERS.map((t) => ({ from: t.min, to: t.max + 1, color: t.color }))}
        />
      </div>

      <div className="section-title">Geschätztes 1RM</div>
      <div className="card">
        <LineChart series={[{ points: sessions.filter((x) => x.bestE1rm != null).map((x) => ({ x: x.date, y: x.bestE1rm! })), color: 'var(--gold-2)', area: true }]} yFormat={(v) => fmtKg(v, 0)} />
      </div>

      {rec && (rec.heaviest || rec.bestVolume) && (
        <>
          <div className="section-title">Rekorde</div>
          <div className="grid2">
            <div className="kpi"><div className="v">{rec.bestE1rm ? fmtKg(rec.bestE1rm.value) : '–'} kg</div><div className="l">Bestes e1RM</div></div>
            <div className="kpi"><div className="v">{rec.heaviest ? `${fmtKg(rec.heaviest.weight)} × ${rec.heaviest.reps}` : '–'}</div><div className="l">Schwerster Satz</div></div>
            {([1, 3, 5, 10] as const).map((n) => (
              <div className="kpi" key={n}><div className="v">{rec.repMax[n] ? fmtKg(rec.repMax[n]!.weight) + ' kg' : '–'}</div><div className="l">{n}RM (≥ {n} Wdh.)</div></div>
            ))}
            <div className="kpi"><div className="v">{rec.bestVolume ? fmtKg(rec.bestVolume.value, 0) : '–'} kg</div><div className="l">Bestes Volumen</div></div>
            <div className="kpi"><div className="v">{sessions.length}</div><div className="l">Einheiten</div></div>
          </div>
        </>
      )}

      {ex.howTo && (
        <>
          <div className="section-title">Ausführung</div>
          <div className="card small">{ex.howTo}</div>
        </>
      )}

      <div className="section-title">Geräte-Einstellungen</div>
      <div className="card">
        <EquipmentSettings ex={ex} />
      </div>

      {info && (
        <>
          <div className="section-title">Vergleichsdaten</div>
          <div className="card small">
            <div style={{ fontWeight: 650 }}>{info.name}</div>
            <div className="muted mt">{info.sample}</div>
            <div className="muted mt">
              Quelle:{' '}
              {info.url.split(' | ').map((u) => (
                <a key={u} href={u} target="_blank" rel="noreferrer" style={{ marginRight: 8 }}>
                  Strength Level
                </a>
              ))}
            </div>
          </div>
        </>
      )}
      <button
        className={'btn block mt2' + (ex.section === 'mein-gym' ? '' : ' primary')}
        data-testid="toggle-mygym"
        onClick={() => {
          const home = ex.id.startsWith('hs-') ? 'hammer' : ex.custom ? 'mein-gym' : ex.order <= 11 ? 'mein-gym' : 'weitere';
          const next = ex.section === 'mein-gym' ? (home === 'mein-gym' ? 'weitere' : home) : 'mein-gym';
          updateExercise(ex.id, { section: next });
          toast(next === 'mein-gym' ? 'Zu „Mein Gym“ hinzugefügt' : 'Aus „Mein Gym“ entfernt');
        }}
      >
        <Icon name={ex.section === 'mein-gym' ? 'x' : 'plus'} /> {ex.section === 'mein-gym' ? 'Aus „Mein Gym“ entfernen' : 'Zu „Mein Gym“ hinzufügen'}
      </button>
      {ex.custom && (
        <button className="btn danger block mt2" onClick={() => { updateExercise(ex.id, { archived: !ex.archived }); onClose(); }}>
          {ex.archived ? 'Wiederherstellen' : 'Übung archivieren'}
        </button>
      )}
    </Sheet>
  );
}

/** Geräte-Einstellungen einer Übung – auch im Onboarding-Schritt „Geräte prüfen“ verwendet. */
export function EquipmentSettings({ ex, compact }: { ex: Exercise; compact?: boolean }) {
  const s = useAppState();
  const eq = ex.equipmentId ? s.equipment[ex.equipmentId] : undefined;
  const isCable = ex.loadType === 'cableStack';
  const isStack = ex.loadType === 'stack' || isCable;
  return (
    <div className="stack">
      {eq?.modelOptions && (
        <div className="field">
          <span>Modell</span>
          <div className="stack" style={{ gap: 8 }}>
            {eq.modelOptions.map((m) => (
              <button
                key={m}
                className={'opt' + (eq.model === m ? ' on' : '')}
                onClick={() => {
                  updateEquipment(eq.id, { model: m, confirmed: true });
                  const stack = /select|steck/i.test(m);
                  // Alle Übungen dieses Geräts umstellen
                  for (const e of s.exercises.filter((x) => x.equipmentId === eq.id)) {
                    updateExercise(e.id, stack
                      ? { loadType: 'stack', category: 'stackMachine', inputHint: 'Zahl am Gewichtsblock.', step: 5 }
                      : { loadType: 'platesTotal', category: 'plateMachine', inputHint: 'Scheiben beider Seiten zusammen. Einarmige Sätze markieren – sie zählen nicht fürs Ranking.', step: 2.5 });
                  }
                }}
              >
                <span className="radio" />
                <span>
                  <b>{/select|steck/i.test(m) ? 'Steckgewicht' : 'Scheiben (Plate-Loaded)'}</b>
                  <span className="muted small" style={{ display: 'block' }}>{m}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
      {ex.loadType === 'smithPlates' && eq && (
        <>
          <div className="field">
            <span>Gewicht der Stange (kg)</span>
            <NumberField value={eq.barWeightKg ?? 0} step={0.5} min={0} max={40} onChange={(v) => updateEquipment(eq.id, { barWeightKg: v ?? 0, confirmed: true })} ariaLabel="Stangengewicht" />
            <small className="muted">Hammer Strength gibt 13,6 kg (30 lb) Startwiderstand an.</small>
          </div>
          <div className="field">
            <span>Stangenführung</span>
            <Segmented value={eq.barPath ?? 'schraeg'} onChange={(v) => updateEquipment(eq.id, { barPath: v, confirmed: true })} options={[{ value: 'schraeg', label: 'Schräg (7°)' }, { value: 'senkrecht', label: 'Senkrecht' }]} />
          </div>
        </>
      )}
      {ex.inclineDeg != null && (
        <div className="field">
          <span>Bankwinkel (°)</span>
          <NumberField value={ex.inclineDeg} step={5} min={0} max={90} onChange={(v) => updateExercise(ex.id, { inclineDeg: v ?? 0 })} ariaLabel="Bankwinkel" />
          {ex.inclineDeg > 55 && <small style={{ color: 'var(--warn)' }}>Ab etwa 55° arbeitet vor allem die Schulter. Die Übung bleibt der Brust zugeordnet.</small>}
        </div>
      )}
      {isStack && eq && !isCable && (
        <div className="field">
          <span>Maximales Gewicht am Block (kg)</span>
          {eq.maxStackOptions && (
            <Segmented value={String(eq.maxStackKg ?? '')} onChange={(v) => updateEquipment(eq.id, { maxStackKg: Number(v), confirmed: true })} options={eq.maxStackOptions.map((o) => ({ value: String(o), label: `${o} kg` }))} />
          )}
          <NumberField value={eq.maxStackKg ?? null} step={5} min={0} max={400} onChange={(v) => updateEquipment(eq.id, { maxStackKg: v ?? undefined, confirmed: true })} ariaLabel="Maximales Gewicht" />
        </div>
      )}
      {isCable && eq && (
        <div className="field">
          <span>Übersetzung des Kabelturms</span>
          <Segmented
            value={eq.cableRatio == null ? 'x' : String(eq.cableRatio)}
            onChange={(v) => updateEquipment(eq.id, { cableRatio: v === 'x' ? null : Number(v), confirmed: true })}
            options={[{ value: '1', label: '1:1' }, { value: '2', label: '2:1' }, { value: '4', label: '4:1' }, { value: 'x', label: '?' }]}
          />
          <small className="muted">Steht meist auf einem Aufkleber am Gerät. Gilt für alle Kabelübungen. Ranking nutzt die Zahl am Block.</small>
        </div>
      )}
      {!compact && (
        <>
          <div className="field">
            <span>2000-Elo-Ziel (kg × 10 Wdh.)</span>
            <NumberField value={ex.eloCapWeight ?? null} step={ex.step} min={0} max={1000} placeholder="kein Ziel" onChange={(v) => updateExercise(ex.id, { eloCapWeight: v && v > 0 ? v : null })} ariaLabel="2000-Elo-Ziel" />
            <small className="muted">
              Mit diesem Gewicht für 10 Wiederholungen erreichst du 2000 Elo. Darüber gilt die Vergleichsgruppe nur noch bis 1000 Elo, danach wird es Stufe für Stufe schwerer.
              {ex.loadType === 'dumbbellSingle' ? ' Gewicht einer Hantel.' : ex.loadType === 'bodyweightPlus' ? ' Zusatzgewicht.' : ex.loadType === 'smithPlates' ? ' Scheiben ohne Stange.' : ''} Leer = nur Vergleichsgruppe.
            </small>
          </div>
          <div className="field">
            <span>Kalibrierungsfaktor</span>
            <NumberField value={ex.calibrationFactor} step={0.05} min={0.3} max={2} onChange={(v) => updateExercise(ex.id, { calibrationFactor: Math.round((v ?? 1) * 100) / 100 || 1 })} ariaLabel="Kalibrierungsfaktor" />
            <small className="muted">Fühlt sich das Gerät deutlich leichter an als üblich, Wert unter 1 setzen (z. B. 0,85). Standard: 1.</small>
          </div>
          <div className="field">
            <span>Schrittweite für +/−</span>
            <Segmented value={String(ex.step)} onChange={(v) => updateExercise(ex.id, { step: Number(v) })} options={[1, 1.25, 2.5, 5].map((n) => ({ value: String(n), label: fmtKg(n, 2) }))} />
          </div>
        </>
      )}
    </div>
  );
}
