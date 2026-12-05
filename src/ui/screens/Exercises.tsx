import { useState } from 'react';
import { useOverview } from '../../app/hooks';
import { newExercise, upsertExercise, useAppState } from '../../app/store';
import { MUSCLE_GROUPS, type Category, type Exercise, type LoadType, type MuscleGroup } from '../../data/types';
import { Icon } from '../icons';
import { navigate } from '../../app/router';
import { Field, Segmented, Sheet, toast } from '../components/kit';
import { RankBadge } from '../components/RankBadge';
import { ExerciseDetail } from './ExerciseDetail';

/** Hauptmuskel einer Übung (höchste Gewichtung) */
export function primaryOf(e: Exercise): MuscleGroup {
  return (Object.entries(e.muscles) as [MuscleGroup, number][]).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'core';
}

export function ExercisesScreen() {
  const s = useAppState();
  const ov = useOverview();
  const [q, setQ] = useState('');
  const [detail, setDetail] = useState<string | null>(null);
  const [showMore, setShowMore] = useState(false);
  const [create, setCreate] = useState(false);
  const match = (e: Exercise) => !e.deletedAt && e.name.toLowerCase().includes(q.toLowerCase());
  const mine = s.exercises.filter((e) => e.section === 'mein-gym' && !e.archived && match(e));
  const more = s.exercises.filter((e) => e.section === 'weitere' && !e.archived && match(e));
  const hammer = s.exercises.filter((e) => e.section === 'hammer' && !e.archived && match(e));
  const [showHammer, setShowHammer] = useState(false);
  const hammerGroups = MUSCLE_GROUPS.map((g) => [g.label, hammer.filter((e) => primaryOf(e) === g.id)] as const).filter(([, l]) => l.length);
  const archived = s.exercises.filter((e) => e.archived && match(e));

  const row = (e: Exercise) => {
    const eq = e.equipmentId ? s.equipment[e.equipmentId] : undefined;
    const r = ov.exercises[e.id];
    return (
      <button key={e.id} className="list-item" onClick={() => setDetail(e.id)}>
        {r ? <RankBadge info={r.tier} size={36} /> : <RankBadge unranked size={36} />}
        <div className="grow">
          <div className="title">{e.name}</div>
          <div className="meta">
            {e.section === 'hammer' && eq ? `${(eq.model ?? '').split(' ')[0]}${e.eloCapWeight ? ` · 2000 bei ${e.eloCapWeight} kg × 10` : ' · ohne Rang'}` : eq ? `${eq.brand} · ${eq.model ?? eq.name}` : e.category === 'dumbbell' ? 'Kurzhanteln' : e.category === 'barbell' ? 'Langhantel' : e.category === 'bodyweight' ? 'Körpergewicht' : 'Gerät'}
            {eq && !eq.confirmed ? ' · ungeprüft' : ''}
          </div>
        </div>
        {r && <b className="num">{r.elo}</b>}
        <Icon name="chevron" className="chev" />
      </button>
    );
  };

  return (
    <div className="screen">
      <div className="header">
        <div className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
          <button className="icon-btn" onClick={() => (history.length > 1 ? history.back() : navigate('training'))} aria-label="Zurück" style={{ marginTop: 4 }}><Icon name="back" /></button>
          <div>
          <h1>Übungen</h1>
          <div className="sub">{mine.length} in „Mein Gym“</div>
          </div>
        </div>
        <button className="btn sm" onClick={() => setCreate(true)}>
          <Icon name="plus" /> Eigene
        </button>
      </div>
      <div style={{ position: 'relative' }}>
        <input className="input" placeholder="Übung suchen …" value={q} onChange={(e) => setQ(e.target.value)} style={{ paddingLeft: 42 }} />
        <span style={{ position: 'absolute', left: 14, top: 14, color: 'var(--faint)' }}><Icon name="search" size={20} /></span>
      </div>
      <div className="section-title">Mein Gym</div>
      <div className="card flush list">{mine.length ? mine.map(row) : <div className="list-item muted">Keine Treffer</div>}</div>

      <div className="section-title">
        Hammer-Strength-Geräte
        <button onClick={() => setShowHammer(!showHammer)} data-testid="toggle-hammer">{showHammer || q ? 'Einklappen' : `Anzeigen (${hammer.length})`}</button>
      </div>
      {(showHammer || q) && hammer.length > 0 && (
        <>
          <div className="tiny muted" style={{ margin: '-4px 4px 10px' }}>Tippe ein Gerät an und füge es zu „Mein Gym“ hinzu, wenn es in deinem Studio steht. Die 2000-Ziele sind so skaliert, dass sie ungefähr so schwer sind wie deine eigenen.</div>
          {hammerGroups.map(([label, list]) => (
            <div key={label}>
              <div className="tiny faint" style={{ margin: '10px 6px 6px', fontWeight: 650 }}>{label}</div>
              <div className="card flush list">{list.map(row)}</div>
            </div>
          ))}
        </>
      )}

      <div className="section-title">
        Weitere Übungen
        <button onClick={() => setShowMore(!showMore)}>{showMore || q ? 'Einklappen' : `Anzeigen (${more.length})`}</button>
      </div>
      {(showMore || q) && <div className="card flush list">{more.map(row)}</div>}

      {archived.length > 0 && (
        <>
          <div className="section-title">Archiviert</div>
          <div className="card flush list">{archived.map(row)}</div>
        </>
      )}

      <ExerciseDetail exerciseId={detail} onClose={() => setDetail(null)} />
      <NewExerciseSheet open={create} onClose={() => setCreate(false)} />
    </div>
  );
}

const LOAD_OPTIONS: { value: LoadType; label: string; category: Category; hint: string; step: number }[] = [
  { value: 'stack', label: 'Steckgewicht (Zahl am Block)', category: 'stackMachine', hint: 'Zahl am Gewichtsblock.', step: 5 },
  { value: 'platesTotal', label: 'Maschine mit Scheiben', category: 'plateMachine', hint: 'Aufgelegte Scheiben gesamt.', step: 2.5 },
  { value: 'cableStack', label: 'Kabelzug', category: 'cable', hint: 'Zahl am Gewichtsblock.', step: 2.5 },
  { value: 'dumbbellSingle', label: 'Kurzhantel (Gewicht einer Hantel)', category: 'dumbbell', hint: 'Gewicht einer Hantel.', step: 1 },
  { value: 'total', label: 'Langhantel (Gesamtgewicht)', category: 'barbell', hint: 'Gesamtgewicht inkl. Stange.', step: 2.5 },
  { value: 'bodyweightPlus', label: 'Körpergewicht + Zusatzgewicht', category: 'bodyweight', hint: 'Zusatzgewicht (0 = nur Körpergewicht).', step: 2.5 },
];

function NewExerciseSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState('');
  const [load, setLoad] = useState<LoadType>('stack');
  const [primary, setPrimary] = useState<MuscleGroup>('brust');
  const [secondary, setSecondary] = useState<MuscleGroup[]>([]);
  const [section, setSection] = useState<'mein-gym' | 'weitere'>('mein-gym');
  const save = () => {
    if (!name.trim()) {
      toast('Bitte einen Namen eingeben');
      return;
    }
    const opt = LOAD_OPTIONS.find((o) => o.value === load)!;
    const muscles: Exercise['muscles'] = { [primary]: 1 };
    for (const g of secondary) if (g !== primary) muscles[g] = 0.3;
    upsertExercise(newExercise({ name: name.trim(), loadType: load, category: opt.category, inputHint: opt.hint, step: opt.step, muscles, section }));
    toast('Übung angelegt');
    setName('');
    setSecondary([]);
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Eigene Übung">
      <div className="stack">
        <Field label="Name">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Schulterdrücken Maschine" />
        </Field>
        <Field label="Gewichtsart">
          <select className="input" value={load} onChange={(e) => setLoad(e.target.value as LoadType)}>
            {LOAD_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </Field>
        <Field label="Primärer Muskel">
          <select className="input" value={primary} onChange={(e) => setPrimary(e.target.value as MuscleGroup)}>
            {MUSCLE_GROUPS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
          </select>
        </Field>
        <div className="field">
          <span>Sekundäre Muskeln</span>
          <div className="row wrap" style={{ gap: 6 }}>
            {MUSCLE_GROUPS.filter((g) => g.id !== primary).map((g) => {
              const on = secondary.includes(g.id);
              return (
                <button key={g.id} className={'chip' + (on ? ' accent' : '')} style={{ padding: '7px 12px', fontSize: 13 }} onClick={() => setSecondary(on ? secondary.filter((x) => x !== g.id) : [...secondary, g.id])}>
                  {g.label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="field">
          <span>Bereich</span>
          <Segmented value={section} onChange={setSection} options={[{ value: 'mein-gym', label: 'Mein Gym' }, { value: 'weitere', label: 'Weitere' }]} />
        </div>
        <div className="muted small">Eigene Übungen haben noch keine Vergleichsdaten – Fortschritt und Rekorde werden trotzdem getrackt.</div>
        <button className="btn primary block" onClick={save}>Anlegen</button>
      </div>
    </Sheet>
  );
}
