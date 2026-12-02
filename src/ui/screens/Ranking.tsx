import { useMemo, useState } from 'react';
import { rankCtx, useOverview } from '../../app/hooks';
import { updateProfile, useAppState } from '../../app/store';
import { MUSCLE_GROUPS, type MuscleGroup } from '../../data/types';
import { eloHistory } from '../../ranking/engine';
import { AGE_FACTOR, hasStandard, STANDARDS_VERSION } from '../../ranking/standards';
import { TIERS } from '../../ranking/tiers';
import { fmtKg, fmtPct } from '../format';
import { Icon } from '../icons';
import { AnimatedNumber, ConfidenceChip, Empty, Segmented, Sheet } from '../components/kit';
import { BodyMap } from '../components/BodyMap';
import { LineChart } from '../components/LineChart';
import { RankBadge } from '../components/RankBadge';
import { ExerciseDetail } from './ExerciseDetail';
import { navigate } from '../../app/router';

export function ComparisonToggle() {
  const s = useAppState();
  return (
    <Segmented
      label="Vergleichsgruppe"
      value={s.profile.comparisonMode}
      onChange={(v) => updateProfile({ comparisonMode: v })}
      options={[
        { value: 'age', label: `Altersgruppe (${s.profile.ageGroup})` },
        { value: 'all', label: 'Alle Männer' },
      ]}
    />
  );
}

export function RankingScreen() {
  const s = useAppState();
  const ov = useOverview();
  const [detail, setDetail] = useState<string | null>(null);
  const [info, setInfo] = useState(false);
  const [group, setGroup] = useState<MuscleGroup | null>(null);
  const overallHist = useMemo(() => eloHistory(rankCtx(s), { kind: 'overall' }), [s.workouts, s.profile.comparisonMode, s.bodyweights, s.equipment, s.exercises]);

  const ranked = s.exercises.filter((e) => ov.exercises[e.id]).sort((a, b) => ov.exercises[b.id].elo - ov.exercises[a.id].elo);
  const unranked = s.exercises.filter((e) => !ov.exercises[e.id] && e.section === 'mein-gym' && !e.archived && !e.deletedAt);
  const groupElos = Object.fromEntries(Object.entries(ov.groups).map(([k, v]) => [k, v!.elo])) as Partial<Record<MuscleGroup, number>>;
  const missingLabels = ov.overall?.missing.map((m) => MUSCLE_GROUPS.find((g) => g.id === m)!.label) ?? [];
  const legsMissing = !!ov.overall?.missing.includes('beine');

  return (
    <div className="screen">
      <div className="header">
        <div>
          <h1>Ranking</h1>
          <div className="sub">Elo 0–2000 · Median = 1000</div>
        </div>
        <button className="icon-btn" onClick={() => setInfo(true)} aria-label="Wie funktioniert das Ranking?">
          <Icon name="info" />
        </button>
      </div>

      <ComparisonToggle />

      {!ov.overall ? (
        <div className="card mt">
          <Empty icon="trophy" title="Noch keine Ränge" action={<button className="btn primary" onClick={() => navigate('training')}>Training starten</button>}>
            Hake mindestens einen Arbeitssatz ab und beende das Training – dann berechnet LiftRank deine Elo für jede Übung, jede Muskelgruppe und insgesamt.
          </Empty>
        </div>
      ) : (
        <>
          <div className="card glow mt" style={{ ['--glow' as string]: ov.overall.tier.tier.glow + '40' }} data-testid="overall">
            <div className="hero" style={{ ['--tier' as string]: ov.overall.tier.tier.glow }}>
              <RankBadge info={ov.overall.tier} size={104} glow halo />
              <div style={{ flex: 1 }}>
                <div className="muted small">Gesamtrang</div>
                <div className="elo">
                  <AnimatedNumber value={ov.overall.elo} />
                </div>
                <div className="tier-name" style={{ color: ov.overall.tier.tier.glow }}>{ov.overall.tier.label}</div>
              </div>
            </div>
            <div className="mt">
              <div className="spread small muted mb" style={{ marginBottom: 6 }}>
                <span>{ov.overall.tier.nextLabel ? `bis ${ov.overall.tier.nextLabel}` : 'Höchste Stufe erreicht'}</span>
                <span>{ov.overall.tier.nextAt ? `${ov.overall.tier.nextAt - ov.overall.elo} Elo` : ''}</span>
              </div>
              <div className="progress"><i style={{ width: `${Math.round(ov.overall.tier.progress * 100)}%`, background: `linear-gradient(90deg, ${ov.overall.tier.tier.color}, ${ov.overall.tier.tier.glow})`, color: ov.overall.tier.tier.glow }} /></div>
            </div>
            <div className="small muted mt">
              {ov.overall.covered}/{ov.overall.total} Muskelgruppen bewertet{missingLabels.length ? ` – ${missingLabels.join(', ')} fehlen` : ''}.
            </div>
          </div>

          {legsMissing && !s.profile.legsHintDismissed && (
            <div className="banner mt" style={{ marginBottom: 0 }}>
              <Icon name="info" />
              <div className="grow small">
                In deinem Plan sind keine Bein- und Core-Übungen. Sie zählen deshalb nicht in die Gesamt-Elo – nicht als 0. Unter <b>Übungen → Weitere</b> kannst du welche hinzufügen.
              </div>
              <button className="icon-btn" aria-label="Hinweis ausblenden" onClick={() => updateProfile({ legsHintDismissed: true })}>
                <Icon name="x" />
              </button>
            </div>
          )}

          {overallHist.length > 1 && (
            <>
              <div className="section-title">Verlauf Gesamt-Elo</div>
              <div className="card">
                <LineChart series={[{ points: overallHist.map((p) => ({ x: p.date, y: p.elo })), color: ov.overall.tier.tier.color, area: true }]} />
              </div>
            </>
          )}

          <div className="section-title">Muskelkarte</div>
          <div className="card">
            <BodyMap groups={groupElos} onSelect={(g) => setGroup(g)} />
            <div className="row wrap mt" style={{ justifyContent: 'center', gap: 6 }}>
              {TIERS.map((t) => (
                <span key={t.id} className="chip" style={{ gap: 6 }}>
                  <i style={{ width: 9, height: 9, borderRadius: 3, background: t.color, display: 'inline-block' }} />
                  {t.name}
                </span>
              ))}
            </div>
          </div>

          <div className="section-title">Muskelgruppen</div>
          <div className="card flush">
            {MUSCLE_GROUPS.map((g) => {
              const gr = ov.groups[g.id];
              return (
                <button key={g.id} className="rank-row" onClick={() => setGroup(g.id)}>
                  {gr ? <RankBadge info={gr.tier} size={42} /> : <RankBadge unranked size={42} />}
                  <div>
                    <div style={{ fontWeight: 700 }}>{g.label}</div>
                    <div className="muted small">{gr ? `${gr.tier.label} · ${gr.contributors.length} Übung${gr.contributors.length === 1 ? '' : 'en'}` : 'Noch nicht bewertet'}</div>
                  </div>
                  <div className="elo-s">{gr ? gr.elo : '–'}</div>
                </button>
              );
            })}
          </div>

          <div className="section-title">Übungen</div>
          <div className="card flush" data-testid="exercise-ranks">
            {ranked.map((e) => {
              const r = ov.exercises[e.id];
              return (
                <button key={e.id} className="rank-row" onClick={() => setDetail(e.id)}>
                  <RankBadge info={r.tier} size={42} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.name}</div>
                    <div className="muted small" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {r.tier.label}{r.scaleOnly ? '' : ` · stärker als ${fmtPct(r.percentile)} %`}{r.next ? ` · +${fmtKg(r.next.delta)} kg bis ${r.next.label}` : ''}
                    </div>
                    <div style={{ marginTop: 4 }}><ConfidenceChip c={r.confidence} /></div>
                  </div>
                  <div className="elo-s">{r.elo}</div>
                </button>
              );
            })}
          </div>
        </>
      )}

      {unranked.length > 0 && (
        <>
          <div className="section-title">Noch ohne Rang</div>
          <div className="card flush list">
            {unranked.map((e) => (
              <button key={e.id} className="list-item" onClick={() => setDetail(e.id)}>
                <RankBadge unranked size={34} />
                <div className="grow">
                  <div className="title">{e.name}</div>
                  <div className="meta">{hasStandard(e.standardsKey) ? 'Noch kein Arbeitssatz in den letzten 90 Tagen' : 'Keine Vergleichsdaten'}</div>
                </div>
                <Icon name="chevron" className="chev" />
              </button>
            ))}
          </div>
        </>
      )}

      <ExerciseDetail exerciseId={detail} onClose={() => setDetail(null)} />
      <GroupSheet group={group} onClose={() => setGroup(null)} onOpenExercise={(id) => { setGroup(null); setDetail(id); }} />
      <RankingInfo open={info} onClose={() => setInfo(false)} />
    </div>
  );
}

function GroupSheet({ group, onClose, onOpenExercise }: { group: MuscleGroup | null; onClose: () => void; onOpenExercise: (id: string) => void }) {
  const s = useAppState();
  const ov = useOverview();
  const g = MUSCLE_GROUPS.find((x) => x.id === group);
  const gr = group ? ov.groups[group] : undefined;
  const hist = useMemo(() => (group ? eloHistory(rankCtx(s), { kind: 'group', id: group }) : []), [group, s.workouts, s.profile.comparisonMode]);
  if (!g) return null;
  const exs = s.exercises.filter((e) => e.muscles[g.id] && !e.deletedAt && !e.archived);
  return (
    <Sheet open={!!group} onClose={onClose} title={g.label}>
      {gr ? (
        <div className="hero mb" style={{ ['--tier' as string]: gr.tier.tier.glow }}>
          <RankBadge info={gr.tier} size={72} glow halo />
          <div>
            <div className="elo num" style={{ fontSize: 44 }}>{gr.elo}</div>
            <div className="tier-name" style={{ color: gr.tier.tier.glow }}>{gr.tier.label}</div>
          </div>
        </div>
      ) : (
        <p className="muted">Diese Muskelgruppe ist noch nicht bewertet.</p>
      )}
      {hist.length > 1 && <div className="card mb"><LineChart series={[{ points: hist.map((p) => ({ x: p.date, y: p.elo })), color: gr?.tier.tier.color ?? '#ead7a8', area: true }]} /></div>}
      <div className="muted small mb">Gewichteter Mittelwert: primäre Übungen zählen voll, sekundäre mit 30 %.</div>
      <div className="card flush list">
        {exs.map((e) => {
          const r = ov.exercises[e.id];
          const w = e.muscles[g.id]!;
          return (
            <button key={e.id} className="list-item" onClick={() => onOpenExercise(e.id)}>
              {r ? <RankBadge info={r.tier} size={32} /> : <RankBadge unranked size={32} />}
              <div className="grow">
                <div className="title">{e.name}</div>
                <div className="meta">{w >= 0.6 ? 'Primär' : 'Sekundär'} · Gewicht {fmtKg(w, 1)}</div>
              </div>
              <b>{r ? r.elo : '–'}</b>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}

export function RankingInfo({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useAppState();
  return (
    <Sheet open={open} onClose={onClose} title="So funktioniert dein Ranking">
      <div className="stack small" style={{ gap: 14 }}>
        <p style={{ margin: 0 }}>
          <b>0 bis 1000 – Vergleichsgruppe.</b> Aus jedem Arbeitssatz wird dein 1RM geschätzt (Epley/Brzycki, max. 15 Wdh.) und mit Tausenden trainierender Lifter bei deinem Körpergewicht verglichen. 1000 = Median.
        </p>
        <p style={{ margin: 0 }}>
          <b>1000 bis 2000 – dein Ziel.</b> Jede Übung hat ein 2000-Ziel (z. B. Multipresse 200 kg × 10). Zwischen Median und Ziel steigt die Elo progressiv: Jede weitere Stufe braucht mehr als die vorige.
          Weniger Gewicht oder weniger Wiederholungen ergeben weniger Elo – 200 kg × 9 ist knapp unter 2000. Ziele änderst du unter Übungen → Geräte-Einstellungen.
        </p>
        <p style={{ margin: 0 }}>
          <b>Aktueller Rang</b> = bester Satz der letzten 90 Tage. Aufwärmsätze und einarmige Sätze an beidarmigen Geräten zählen nie.
        </p>
        <p style={{ margin: 0 }}>
          <b>Vergleichsgruppen.</b> „Alle Männer“ nutzt die Strength-Level-Tabellen (selbst gemeldete Gym-Lifts, nach Körpergewicht). „Altersgruppe ({s.profile.ageGroup})“ skaliert diese
          mit einem Altersfaktor von {fmtKg(AGE_FACTOR, 2)}: Gym-Lifter unter 20 Jahren drücken laut Symmetric-Strength-Daten im Median etwa 91 % dessen, was 20- bis 29-Jährige schaffen.
          Das ist eine Schätzung – deshalb zeigt der Altersvergleich höchstens „Schätzung“ als Sicherheit.
        </p>
        <p style={{ margin: 0 }}>
          <b>Maschinen</b> sind zwischen Herstellern nur bedingt vergleichbar. In den Geräte-Einstellungen kannst du Stangengewicht, Übersetzung und einen Kalibrierungsfaktor setzen.
        </p>
        <div className="grid2">
          {TIERS.map((t) => (
            <div key={t.id} className="row" style={{ gap: 8 }}>
              <RankBadge elo={t.min + 1} size={28} />
              <span><b>{t.name}</b> <span className="muted">{t.min}–{t.max}</span></span>
            </div>
          ))}
        </div>
        <p className="muted" style={{ margin: 0 }}>
          Datenstand {STANDARDS_VERSION}. Rankings sind Schätzungen auf Basis öffentlicher, teils selbst berichteter Daten – kein Gesundheits- oder Leistungsgutachten.
        </p>
      </div>
    </Sheet>
  );
}
