import { useMemo, useState } from 'react';
import { rankCtx, useOverview } from '../../app/hooks';
import { updateProfile, useAppState } from '../../app/store';
import { MUSCLE_GROUPS, type MuscleGroup } from '../../data/types';
import { eloHistory, WINDOW_DAYS } from '../../ranking/engine';
import { haptic, toast } from '../components/kit';
import { sessionsFor } from '../../ranking/progress';
import { fmtEta, forecastNext } from '../../ranking/forecast';
import { renderShareCard } from '../shareCard';
import { saveFile } from '../share';
import { groupLabel } from './ExerciseDetail';
import { play } from '../sound';
import { AGE_FACTOR, hasStandard, STANDARDS_VERSION } from '../../ranking/standards';
import { TIERS } from '../../ranking/tiers';
import { fmtKg, fmtPct } from '../format';
import { Icon } from '../icons';
import { AnimatedNumber, Empty, Segmented, Sheet } from '../components/kit';
import { BodyMap } from '../components/BodyMap';
import { LineChart } from '../components/LineChart';
import { RankBadge, tierRgba } from '../components/RankBadge';
import { primaryOf } from './Exercises';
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
              <RankBadge info={ov.overall.tier} size={118} glow animated />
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

          <div className="section-title">Rang-Galerie</div>
          <RankGallery onOpen={setDetail} />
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
          <RankBadge info={gr.tier} size={96} glow animated />
          <div>
            <div className="elo num" style={{ fontSize: 44 }}>{gr.elo}</div>
            <div className="tier-name" style={{ color: gr.tier.tier.glow }}>{gr.tier.label}</div>
          </div>
        </div>
      ) : (
        <p className="muted">Diese Muskelgruppe ist noch nicht bewertet.</p>
      )}
      {hist.length > 1 && <div className="card mb"><LineChart series={[{ points: hist.map((p) => ({ x: p.date, y: p.elo })), color: gr?.tier.tier.color ?? 'var(--gold-2)', area: true }]} /></div>}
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
          <b>Aktueller Rang</b> = bester Satz der letzten 3 Wochen. Wer länger pausiert, rutscht zurück; der Allzeit-Rang bleibt gespeichert. Aufwärmsätze und einarmige Sätze an beidarmigen Geräten zählen nie.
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

/** Rang-Galerie: eine Karte pro Übung mit Stufe, Elo, Abzeichen, bestem Satz (kg × Wdh.) und Fortschritt zur nächsten Unterstufe.
 * Antippen dreht die Karte um: Rückseite zeigt den Satz, der gerade den Rang bestimmt (bester Satz der letzten 3 Wochen), mit Datum.
 * */
export function RankGallery({ onOpen }: { onOpen: (id: string) => void }) {
  const s = useAppState();
  const ov = useOverview();
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<MuscleGroup | 'alle'>('alle');
  const [flipped, setFlipped] = useState<string[]>([]);
  const [sharing, setSharing] = useState(false);
  const shareCard = async (id: string, btn: HTMLElement) => {
    if (sharing) return;
    const ex = s.exercises.find((x) => x.id === id);
    const r = ov.exercises[id];
    if (!ex || !r) return;
    setSharing(true);
    haptic('tap', null);
    try {
      const badge = btn.closest('.rflip')?.querySelector<SVGSVGElement>('.front .rc-badge svg') ?? null;
      const blob = await renderShareCard(
        {
          tierLabel: r.tier.label,
          tierId: r.tier.tier.id,
          color: r.tier.tier.color,
          glow: r.tier.tier.glow,
          elo: r.elo,
          exercise: ex.name,
          weight: fmtKg(r.best.weight),
          reps: r.best.reps,
          line: r.scaleOnly ? undefined : `Stärker als ${fmtPct(r.percentile).replace(/^>\s*/, 'über ').replace(/^<\s*/, 'unter ')} % der ${groupLabel(s.profile.comparisonMode, s.profile.ageGroup)}`,
          date: r.best.date,
        },
        badge,
      );
      const slug = ex.name.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
      await saveFile(`liftrank-${slug || 'rang'}.png`, blob, 'image/png');
    } catch {
      toast('Bild konnte nicht erstellt werden');
    } finally {
      setSharing(false);
    }
  };
  const fits = (e: (typeof s.exercises)[number]) => !e.deletedAt && !e.archived && e.name.toLowerCase().includes(q.toLowerCase()) && (group === 'alle' || primaryOf(e) === group);
  const ranked = s.exercises.filter((e) => ov.exercises[e.id] && fits(e)).sort((a, b) => ov.exercises[b.id].elo - ov.exercises[a.id].elo);
  const open = s.exercises.filter((e) => !ov.exercises[e.id] && e.section === 'mein-gym' && fits(e));
  const groupsWithData = MUSCLE_GROUPS.filter((g) => s.exercises.some((e) => (ov.exercises[e.id] || e.section === 'mein-gym') && primaryOf(e) === g.id));
  return (
    <>
      <div style={{ position: 'relative' }}>
        <input className="input" placeholder="Übung suchen …" value={q} onChange={(e) => setQ(e.target.value)} style={{ paddingLeft: 42 }} aria-label="Übung in der Galerie suchen" />
        <span style={{ position: 'absolute', left: 14, top: 14, color: 'var(--faint)' }}><Icon name="search" size={20} /></span>
      </div>
      <div className="gallery-tools">
        {(['alle', ...groupsWithData.map((g) => g.id)] as (MuscleGroup | 'alle')[]).map((g) => (
          <button key={g} className={'chip' + (group === g ? ' accent' : '')} style={{ padding: '8px 13px', fontSize: 13, flex: 'none' }} onClick={() => setGroup(g)}>
            {g === 'alle' ? 'Alle' : MUSCLE_GROUPS.find((x) => x.id === g)!.label}
          </button>
        ))}
      </div>
      <div className="gallery" data-testid="exercise-ranks">
        {ranked.map((e, i) => {
          const r = ov.exercises[e.id];
          const t = r.tier.tier;
          const on = flipped.includes(e.id);
          const until = r.best.date + WINDOW_DAYS * 86400000;
          const daysLeft = Math.max(0, Math.ceil((until - Date.now()) / 86400000));
          const flip = () => {
            haptic('tap', null);
            play('flip');
            setFlipped(on ? flipped.filter((x) => x !== e.id) : [...flipped, e.id]);
          };
          return (
            <div
              key={e.id}
              className={'rflip' + (on ? ' on' : '')}
              data-testid={`rcard-${e.id}`}
              style={{
                ['--i' as string]: Math.min(i, 12),
                ['--rc-top' as string]: tierRgba(t.color, 0.62),
                ['--rc-mid' as string]: tierRgba(t.color, 0.2),
                ['--rc-line' as string]: tierRgba(t.glow, 0.5),
                ['--rc-glow' as string]: tierRgba(t.glow, 0.55),
                ['--rc-accent' as string]: t.glow,
                ['--rc-text' as string]: t.id === 'eisen' ? 'var(--text)' : t.glow,
              }}
            >
              <div className="rflip-in" role="button" tabIndex={0} aria-pressed={on} aria-label={`${e.name}: ${r.tier.label}, ${r.elo} Elo. Antippen zum Umdrehen`} onClick={flip} onKeyDown={(ev) => (ev.key === 'Enter' || ev.key === ' ') && (ev.preventDefault(), flip())}>
                <div className="rcard front" aria-hidden={on}>
                  <div className="rc-tier">{r.tier.label}</div>
                  <div className="rc-elo">{r.elo} Elo</div>
                  <div className="rc-badge"><RankBadge info={r.tier} size={112} ornate animated={i < 8 && !on} /></div>
                  <div className="rc-name" style={{ color: 'var(--text)' }}>{e.name}</div>
                  <div className="rc-sets">
                    <div><div className="l">Kg</div><div className="v kg">{fmtKg(r.best.weight)}</div></div>
                    <div><div className="l">Wdh.</div><div className="v reps">{r.best.reps}</div></div>
                  </div>
                  <div className="rc-bar" aria-label={`Fortschritt ${Math.round(r.tier.progress * 100)} %`}><i style={{ width: `${Math.max(4, Math.round(r.tier.progress * 100))}%` }} /></div>
                  <div className="rc-next">{r.next ? `+${fmtKg(r.next.delta)} kg bis ${r.next.label}` : r.elo >= 2000 ? 'Ziel erreicht' : `${2000 - r.elo} Elo bis 2000`}</div>
                </div>
                <div className="rcard back" aria-hidden={!on}>
                  <div className="rc-elo">{r.elo} Elo</div>
                  <div className="rc-tier" style={{ fontSize: 15 }}>Rang-Satz</div>
                  <div className="rc-date">{new Date(r.best.date).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric', year: 'numeric' })}</div>
                  <div className="rc-sets">
                    <div><div className="l">Kg</div><div className="v kg">{fmtKg(r.best.weight)}</div></div>
                    <div><div className="l">Wdh.</div><div className="v reps">{r.best.reps}</div></div>
                  </div>
                  <div className="rc-meta">
                    ≈ {fmtKg(r.best.e1rm)} kg Maximalkraft
                    <br />
                    {daysLeft > 0 ? `zählt noch ${daysLeft} ${daysLeft === 1 ? 'Tag' : 'Tage'}` : 'zählt ab morgen nicht mehr'}
                    {r.allTimeElo > r.elo ? <><br />Allzeit-Bestwert: {r.allTimeElo} Elo</> : null}
                    {on && r.next && (() => {
                      const ex = e;
                      const eq = ex.equipmentId ? s.equipment[ex.equipmentId] : undefined;
                      const fc = forecastNext(sessionsFor(ex, eq, s.workouts, s.bodyweights, s.profile.bodyweightKg).filter((x) => x.bestE1rm != null).map((x) => ({ date: x.date, e1rm: x.bestE1rm! })), r.next.delta);
                      return fc.kind === 'eta' ? <><br /><span style={{ color: 'var(--rc-accent)' }}>{r.next.label} {fmtEta(fc.weeks)}</span></> : null;
                    })()}
                  </div>
                  <div className="rc-actions">
                    <button className="rc-stats" onClick={(ev) => { ev.stopPropagation(); onOpen(e.id); }} tabIndex={on ? 0 : -1} aria-label="Rang-Statistiken">
                      <Icon name="trophy" size={16} /> Statistik
                    </button>
                    <button className="rc-stats" data-testid={`share-${e.id}`} onClick={(ev) => { ev.stopPropagation(); shareCard(e.id, ev.currentTarget); }} tabIndex={on ? 0 : -1} aria-label="Rangkarte als Bild teilen">
                      <Icon name="share" size={16} /> Teilen
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        {open.map((e, i) => (
          <button key={e.id} className="rcard unranked" onClick={() => onOpen(e.id)} style={{ ['--i' as string]: Math.min(ranked.length + i, 12) }}>
            <div className="rc-tier">Noch ohne Rang</div>
            <div className="rc-elo">–</div>
            <div className="rc-badge"><RankBadge unranked size={84} /></div>
            <div className="rc-name">{e.name}</div>
            <div className="rc-next">{hasStandard(e.standardsKey) || e.eloCapWeight ? 'Arbeitssatz loggen' : 'Keine Vergleichsdaten'}</div>
          </button>
        ))}
      </div>
      {!ranked.length && !open.length && <div className="muted center mt2">Keine Übung passt zu deiner Suche.</div>}
    </>
  );
}
