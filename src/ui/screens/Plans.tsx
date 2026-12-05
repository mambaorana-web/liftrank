import { PROGRAMS } from '../../training/programs';
import { useEffect, useMemo, useState } from 'react';
import { defaultWarmups, deleteTemplate, duplicateTemplate, newTemplate, restoreTemplate, saveTemplate, startWorkout, useAppState, visibleTemplates } from '../../app/store';
import { MUSCLE_GROUPS, type Exercise, type MuscleGroup, type Template } from '../../data/types';
import { fmtDate } from '../format';
import { Icon } from '../icons';
import { Empty, haptic, Sheet, toast } from '../components/kit';
import { maybeAutoOpenMusic } from '../components/GymMusic';

const MAX_NAME = 40;
const groupLabel = (g: MuscleGroup) => MUSCLE_GROUPS.find((x) => x.id === g)!.label;

/** Primäre Muskelgruppen eines Plans, in fester Reihenfolge. */
export function planGroups(t: Template, exercises: Exercise[]): MuscleGroup[] {
  const set = new Set<MuscleGroup>();
  for (const it of t.items) {
    const ex = exercises.find((e) => e.id === it.exerciseId);
    if (!ex) continue;
    for (const [g, w] of Object.entries(ex.muscles) as [MuscleGroup, number][]) if (w >= 0.6) set.add(g);
  }
  return MUSCLE_GROUPS.map((g) => g.id).filter((g) => set.has(g));
}

function lastDone(templateId: string, workouts: ReturnType<typeof useAppState>['workouts']): number | null {
  const w = workouts.find((x) => !x.deletedAt && x.endedAt && x.templateId === templateId);
  return w?.endedAt ?? null;
}

// ======================================================================== Plan-Übersicht auf der Trainingsseite
export function PlanSection() {
  const s = useAppState();
  const plans = visibleTemplates(s);
  const [edit, setEdit] = useState<Template | null>(null);
  const [programs, setPrograms] = useState(false);
  const start = (id?: string) => {
    haptic('success');
    maybeAutoOpenMusic();
    startWorkout(id);
  };
  const [hero, ...rest] = plans;

  return (
    <>
      {hero ? (
        <div className="card glow" style={{ ['--glow' as string]: 'rgba(var(--acc-rgb),.26)' }} data-testid="plan-hero">
          <div className="muted small">{hero.lastUsedAt ? 'Zuletzt trainiert' : 'Dein Trainingsplan'}</div>
          <div className="serif" style={{ fontWeight: 500, fontSize: 40, lineHeight: 1.05, letterSpacing: '-0.02em', marginTop: 4 }}>{hero.name}</div>
          <div className="muted small" style={{ marginTop: 6 }}>
            {hero.items.length} Übungen{planGroups(hero, s.exercises).length ? ` für ${planGroups(hero, s.exercises).map(groupLabel).join(', ')}` : ''}
            {lastDone(hero.id, s.workouts) ? `. Zuletzt am ${fmtDate(lastDone(hero.id, s.workouts)!, false)}` : ''}
          </div>
          <button className="btn primary block mt2" onClick={() => start(hero.id)} data-testid="start-template">
            <Icon name="play" /> Training starten
          </button>
          <button className="btn ghost block mt" onClick={() => setEdit(hero)}>
            <Icon name="edit" /> Plan bearbeiten
          </button>
        </div>
      ) : (
        <div className="card glow">
          <Empty icon="list" title="Noch kein Trainingsplan" action={<button className="btn primary" onClick={() => setEdit(newTemplate())}>Ersten Trainingsplan erstellen</button>}>
            Stell dir aus deinen Übungen einen Plan zusammen – zum Beispiel Push, Pull oder Oberkörper.
          </Empty>
        </div>
      )}

      <div className="section-title">Deine Trainingspläne</div>
      <div className="card flush list" data-testid="plan-list">
        {rest.map((t) => (
          <div key={t.id} className="list-item" style={{ paddingRight: 8 }}>
            <button className="grow" style={{ textAlign: 'left', minWidth: 0 }} onClick={() => setEdit(t)} aria-label={`${t.name} bearbeiten`}>
              <div className="title">{t.name}</div>
              <div className="meta">
                {t.items.length} Übungen{planGroups(t, s.exercises).length ? ` · ${planGroups(t, s.exercises).map(groupLabel).join(', ')}` : ''}
              </div>
            </button>
            <button className="icon-btn" onClick={() => start(t.id)} aria-label={`${t.name} starten`}>
              <Icon name="play" />
            </button>
          </div>
        ))}
        <button className="list-item" onClick={() => setEdit(newTemplate())} data-testid="new-plan">
          <span className="chip accent" style={{ padding: 8 }}><Icon name="plus" size={18} /></span>
          <div className="grow">
            <div className="title">Neuer Trainingsplan</div>
            <div className="meta">Übungen aus deinem Pool auswählen</div>
          </div>
        </button>
        <button className="list-item" onClick={() => setPrograms(true)} data-testid="programs">
          <span className="chip" style={{ padding: 8 }}><Icon name="spark" size={18} /></span>
          <div className="grow">
            <div className="title">Fertiges Programm</div>
            <div className="meta">Ganzkörper, Ober-/Unterkörper oder Push · Pull · Beine</div>
          </div>
        </button>
        <button className="list-item" onClick={() => start()}>
          <span className="chip" style={{ padding: 8 }}><Icon name="dumbbell" size={18} /></span>
          <div className="grow">
            <div className="title">Leeres Training</div>
            <div className="meta">Ohne Plan starten und Übungen unterwegs hinzufügen</div>
          </div>
        </button>
      </div>

      {edit && <PlanEditor key={edit.id} plan={edit} onClose={() => setEdit(null)} />}
      <ProgramSheet open={programs} onClose={() => setPrograms(false)} />
    </>
  );
}

function ProgramSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useAppState();
  const alive = new Set(s.exercises.filter((e) => !e.deletedAt && !e.archived).map((e) => e.id));
  const existing = new Set(visibleTemplates(s).map((t) => t.name));
  const add = (p: (typeof PROGRAMS)[number]) => {
    const now = Date.now();
    let made = 0;
    let skipped = 0;
    p.days.forEach((d, i) => {
      const items = d.items.filter((x) => alive.has(x.exerciseId));
      if (!items.length) return;
      // Schon übernommen? Dann nicht doppelt anlegen
      if (existing.has(d.name)) {
        skipped++;
        return;
      }
      made++;
      // In umgekehrter Reihenfolge „zuletzt benutzt“ setzen, damit Tag 1 oben steht
      saveTemplate({ id: crypto.randomUUID?.() ?? `${p.id}-${i}-${now}`, createdAt: now, updatedAt: now, deletedAt: null, name: d.name, items, lastUsedAt: now - i * 1000 }, false);
    });
    if (!made) {
      toast(skipped ? `„${p.name}“ ist schon in deinen Plänen` : 'Für dieses Programm fehlen dir die Übungen');
      return;
    }
    haptic('success');
    toast(`„${p.name}“ angelegt – ${made} ${made === 1 ? 'Plan' : 'Pläne'}${skipped ? ` (${skipped} schon vorhanden)` : ''}`);
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Fertige Programme" wide>
      <div className="stack">
        {PROGRAMS.map((p) => (
          <div key={p.id} className="card" style={{ margin: 0 }}>
            <div className="spread">
              <div>
                <div className="serif" style={{ fontSize: 24 }}>{p.name}</div>
                <div className="muted small">{p.daysPerWeek}× pro Woche · {p.level}</div>
              </div>
              <button className="btn sm primary" onClick={() => add(p)} data-testid={`program-${p.id}`}>Übernehmen</button>
            </div>
            <div className="small muted mt">{p.desc}</div>
            <div className="row wrap mt" style={{ gap: 6 }}>
              {p.days.map((d) => <span key={d.name} className="chip">{d.name} · {d.items.filter((x) => alive.has(x.exerciseId)).length} Übungen</span>)}
            </div>
          </div>
        ))}
        <div className="tiny faint">Die Programme nutzen deine Geräte aus „Mein Gym“. Danach kannst du jeden Plan wie gewohnt bearbeiten.</div>
      </div>
    </Sheet>
  );
}

// ======================================================================== Editor
function MiniStepper({ value, min, max, onChange, label }: { value: number; min: number; max: number; onChange: (v: number) => void; label: string }) {
  return (
    <div className="row" style={{ gap: 4 }} aria-label={label}>
      <button className="icon-btn" style={{ width: 34, height: 34, background: 'var(--surface-2)' }} disabled={value <= min} onClick={() => { haptic(); onChange(Math.max(min, value - 1)); }} aria-label={`${label} weniger`}>
        <Icon name="minus" size={16} />
      </button>
      <span className="num" style={{ minWidth: 20, textAlign: 'center', fontWeight: 700 }}>{value}</span>
      <button className="icon-btn" style={{ width: 34, height: 34, background: 'var(--surface-2)' }} disabled={value >= max} onClick={() => { haptic(); onChange(Math.min(max, value + 1)); }} aria-label={`${label} mehr`}>
        <Icon name="plus" size={16} />
      </button>
    </div>
  );
}

export function PlanEditor({ plan, onClose }: { plan: Template; onClose: () => void }) {
  const s = useAppState();
  const exists = s.templates.some((t) => t.id === plan.id && !t.deletedAt);
  const [name, setName] = useState(plan.name);
  const [items, setItems] = useState(plan.items.map((i) => ({ ...i })));
  const [picker, setPicker] = useState(false);
  const exById = useMemo(() => Object.fromEntries(s.exercises.map((e) => [e.id, e])), [s.exercises]);
  const valid = items.filter((i) => exById[i.exerciseId] && !exById[i.exerciseId].deletedAt);
  const groups = planGroups({ ...plan, items: valid }, s.exercises);
  const workSets = valid.reduce((a, i) => a + i.sets, 0);

  const patch = (idx: number, p: Partial<(typeof items)[number]>) => setItems(items.map((it, i) => (i === idx ? { ...it, ...p } : it)));
  const move = (idx: number, dir: -1 | 1) => {
    const j = idx + dir;
    if (j < 0 || j >= items.length) return;
    const next = items.slice();
    [next[idx], next[j]] = [next[j], next[idx]];
    setItems(next);
  };

  const save = () => {
    const n = name.trim();
    if (!n) return toast('Gib dem Plan einen Namen');
    if (!valid.length) return toast('Füge mindestens eine Übung hinzu');
    saveTemplate({ ...plan, name: n.slice(0, MAX_NAME), items: valid });
    haptic('success');
    toast(exists ? 'Plan gespeichert' : 'Plan erstellt');
    onClose();
  };

  return (
    <>
      <Sheet open onClose={onClose} title={exists ? 'Plan bearbeiten' : 'Neuer Trainingsplan'} wide>
        <div className="stack">
          <label className="field">
            <span>Name</span>
            <input className="input" value={name} maxLength={MAX_NAME} placeholder="z. B. Push, Pull, Oberkörper" onChange={(e) => setName(e.target.value)} data-testid="plan-name" />
          </label>
          <div className="muted small">
            {valid.length} Übungen · {workSets} Arbeitssätze{groups.length ? ` · ${groups.map(groupLabel).join(', ')}` : ''}
          </div>

          <div className="card flush" data-testid="plan-items">
            {items.length === 0 && <div className="list-item muted">Noch keine Übungen. Wähl sie unten aus deinem Pool aus.</div>}
            {items.map((it, idx) => {
              const ex = exById[it.exerciseId];
              if (!ex) return null;
              return (
                <div key={it.exerciseId + idx} style={{ padding: '12px 12px 12px 16px', borderBottom: '1px solid var(--line)' }}>
                  <div className="spread" style={{ alignItems: 'flex-start' }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 650 }}>{idx + 1}. {ex.name}</div>
                      <div className="muted small">{(Object.entries(ex.muscles) as [MuscleGroup, number][]).filter(([, w]) => w >= 0.6).map(([g]) => groupLabel(g)).join(', ')}</div>
                    </div>
                    <div className="row" style={{ gap: 2, flex: 'none' }}>
                      <button className="icon-btn" style={{ width: 36, height: 36 }} disabled={idx === 0} onClick={() => move(idx, -1)} aria-label="Nach oben"><Icon name="up" size={18} /></button>
                      <button className="icon-btn" style={{ width: 36, height: 36 }} disabled={idx === items.length - 1} onClick={() => move(idx, 1)} aria-label="Nach unten"><Icon name="down" size={18} /></button>
                      <button className="icon-btn" style={{ width: 36, height: 36, color: 'var(--danger)' }} onClick={() => setItems(items.filter((_, i) => i !== idx))} aria-label={`${ex.name} entfernen`}><Icon name="trash" size={18} /></button>
                    </div>
                  </div>
                  <div className="row wrap mt" style={{ gap: 18 }}>
                    <div className="row" style={{ gap: 8 }}><span className="small muted">Arbeitssätze</span><MiniStepper value={it.sets} min={1} max={10} label="Arbeitssätze" onChange={(v) => patch(idx, { sets: v })} /></div>
                    <div className="row" style={{ gap: 8 }}><span className="small muted">Aufwärmen</span><MiniStepper value={it.warmups} min={0} max={5} label="Aufwärmsätze" onChange={(v) => patch(idx, { warmups: v })} /></div>
                  </div>
                </div>
              );
            })}
          </div>

          <button className="btn block" onClick={() => setPicker(true)} data-testid="plan-add">
            <Icon name="plus" /> Übungen hinzufügen
          </button>
          <button className="btn primary block" onClick={save} data-testid="plan-save">
            <Icon name="check" /> {exists ? 'Änderungen speichern' : 'Plan erstellen'}
          </button>
          {exists && (
            <div className="grid2">
              <button className="btn" onClick={() => { const c = duplicateTemplate(plan.id); if (c) toast('Plan dupliziert'); onClose(); }}>Duplizieren</button>
              <button
                className="btn danger"
                onClick={() => {
                  deleteTemplate(plan.id);
                  toast(`„${plan.name}“ gelöscht`, { label: 'Rückgängig', run: () => restoreTemplate(plan.id) }, 5000);
                  onClose();
                }}
              >
                <Icon name="trash" /> Löschen
              </button>
            </div>
          )}
        </div>
      </Sheet>
      <MultiPicker
        open={picker}
        selected={items.map((i) => i.exerciseId)}
        onClose={() => setPicker(false)}
        onConfirm={(ids) => {
          const keep = items.filter((i) => ids.includes(i.exerciseId));
          const added = ids.filter((id) => !items.some((i) => i.exerciseId === id)).map((id) => ({ exerciseId: id, sets: 3, warmups: defaultWarmups(id) }));
          setItems([...keep, ...added]);
          setPicker(false);
        }}
      />
    </>
  );
}

// ======================================================================== Mehrfachauswahl aus dem Pool
function MultiPicker({ open, selected, onClose, onConfirm }: { open: boolean; selected: string[]; onClose: () => void; onConfirm: (ids: string[]) => void }) {
  const s = useAppState();
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<MuscleGroup | 'alle'>('alle');
  const [sel, setSel] = useState<string[]>(selected);
  useEffect(() => {
    if (open) {
      setSel(selected);
      setQ('');
      setGroup('alle');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const pool = s.exercises.filter((e) => !e.deletedAt && !e.archived);
  const match = (e: Exercise) => e.name.toLowerCase().includes(q.toLowerCase()) && (group === 'alle' || (e.muscles[group] ?? 0) > 0);
  const sections: [string, Exercise[]][] = [
    ['Mein Gym', pool.filter((e) => e.section === 'mein-gym' && match(e))],
    ['Hammer-Strength-Geräte', pool.filter((e) => e.section === 'hammer' && match(e))],
    ['Weitere Übungen', pool.filter((e) => e.section === 'weitere' && match(e))],
  ];
  const added = sel.filter((id) => !selected.includes(id)).length;
  const removed = selected.filter((id) => !sel.includes(id)).length;
  const toggle = (id: string) => {
    haptic();
    setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  };

  return (
    <Sheet open={open} onClose={onClose} title="Übungen auswählen" wide tall>
      <input className="input" placeholder="Suchen …" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Übungen durchsuchen" />
      <div className="row" style={{ gap: 6, overflowX: 'auto', padding: '12px 0 4px', scrollbarWidth: 'none' }}>
        {(['alle', ...MUSCLE_GROUPS.map((g) => g.id)] as (MuscleGroup | 'alle')[]).map((g) => (
          <button key={g} className={'chip' + (group === g ? ' accent' : '')} style={{ padding: '8px 13px', fontSize: 13 }} onClick={() => setGroup(g)}>
            {g === 'alle' ? 'Alle' : groupLabel(g)}
          </button>
        ))}
      </div>
      {sections.map(([title, list]) =>
        list.length ? (
          <div key={title}>
            <div className="section-title">{title}</div>
            <div className="card flush list">
              {list.map((e) => {
                const on = sel.includes(e.id);
                return (
                  <button key={e.id} className="list-item" onClick={() => toggle(e.id)} role="checkbox" aria-checked={on} data-testid={`pick-${e.id}`}>
                    <span className={'check-btn' + (on ? ' on' : '')} style={{ width: 34, height: 34, borderRadius: 11, animation: 'none' }}>
                      <Icon name="check" stroke={2.8} size={18} />
                    </span>
                    <div className="grow">
                      <div className="title">{e.name}</div>
                      <div className="meta">{(Object.entries(e.muscles) as [MuscleGroup, number][]).filter(([, w]) => w >= 0.6).map(([g]) => groupLabel(g)).join(', ')}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null,
      )}
      {sections.every(([, l]) => !l.length) && <div className="muted center mt2">Keine Übung passt zu deiner Suche.</div>}
      <div style={{ position: 'sticky', bottom: 0, paddingTop: 14, background: 'linear-gradient(180deg, transparent, var(--night-2) 30%)' }}>
        <button className="btn primary block" onClick={() => onConfirm(sel)} data-testid="pick-confirm">
          {added && !removed ? `${added} Übung${added === 1 ? '' : 'en'} übernehmen` : removed && !added ? `${removed} entfernen` : added || removed ? 'Auswahl übernehmen' : 'Fertig'}
        </button>
      </div>
    </Sheet>
  );
}
