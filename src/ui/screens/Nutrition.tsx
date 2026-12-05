import { useEffect, useMemo, useRef, useState } from 'react';
import {
  addBodyweight, addWater, copyEntries, deleteLogEntry, deleteMeal, logFood, logMeal, logQuick, saveMeal, restoreLogEntry, saveCustomFood, setNutritionProfile, setPlanState, toggleFavorite, updateLogEntry, updateProfile, useAppState, type AppState,
} from '../../app/store';
import { ageAt, bodyweightAt } from '../../ranking/engine';
import { adaptiveTdee, weightTrend } from '../../nutrition/adaptive';
import { ACTIVITY_LEVELS, computeTargets, defaultNutritionProfile, DEFAULT_PROTEIN_PER_KG, etaWeeks, formulaTdee, isMinor, minHealthyWeight, type Body, type Targets } from '../../nutrition/energy';
import { entryNutrients, nutrientsFor, proteinDensity, sumEntries, type Nutrients } from '../../nutrition/foodmath';
import { offByBarcode, offSearch } from '../../nutrition/off';
import { cameraSupported, decodeImageFile, startScanner, type ScannerHandle } from '../../nutrition/scanner';
import { planWeek, shoppingList, slotShares, templateAllowed, type PlannedDay } from '../../nutrition/planner';
import { searchFoods } from '../../nutrition/search';
import { FOOD_CATEGORY_LABEL, MEAL_SLOTS, type DietType, type Food, type FoodCategory, type FoodTag, type Goal, type LogEntry, type MealSlot, type NutritionProfile } from '../../nutrition/types';
import { useFoodDb } from '../../nutrition/useFoods';
import { fmtDate, fmtInt, fmtKg, todayStr } from '../format';
import { Icon } from '../icons';
import { AnimatedNumber, Empty, haptic, NumberField, Segmented, Sheet, Switch, toast } from '../components/kit';
import { CoinPill } from '../components/Coins';

const DAY = 86_400_000;
const shiftDate = (iso: string, d: number) => todayStr(new Date(new Date(iso + 'T12:00:00').getTime() + d * DAY));
const slotLabel = (s: MealSlot) => MEAL_SLOTS.find((x) => x.id === s)!.label;

export function bodyNow(s: AppState): Body | null {
  const age = ageAt(s.profile.birthDate, Date.now());
  const bw = bodyweightAt(s.bodyweights, s.profile.bodyweightKg, Date.now());
  if (age == null || !s.profile.heightCm || !bw.known) return null;
  return { age, heightCm: s.profile.heightCm, weightKg: bw.kg };
}

/** Ziele inkl. adaptivem Verbrauch. */
export function useTargets(db: ReturnType<typeof useFoodDb>) {
  const s = useAppState();
  return useMemo(() => {
    const b0 = bodyNow(s);
    const p = s.nutri.profile;
    if (!b0 || !p) return null;
    const body: Body = { ...b0, bodyFatPct: p.bodyFatPct ?? null };
    const f = formulaTdee(body, p.pal, p.trainingDaysPerWeek).tdee;
    const base = computeTargets(body, p);
    const intake = new Map<string, number>();
    for (const e of s.nutri.log) intake.set(e.date, (intake.get(e.date) ?? 0) + entryNutrients(e, db.map).kcal);
    const ad = adaptiveTdee(s.bodyweights.filter((b) => !b.deletedAt), intake, f, todayStr(), base.kcal);
    const targets = ad.confidence > 0 ? computeTargets(body, p, ad.blended) : base;
    return { body, profile: p, targets, adaptive: ad, formula: Math.round(f) };
  }, [s.profile, s.bodyweights, s.nutri.profile, s.nutri.log, db.map]);
}

// ======================================================================== Bausteine
function Ring({ value, goal, size = 150, label, sub }: { value: number; goal: number; size?: number; label: string; sub: string }) {
  const r = size / 2 - 10;
  const c = 2 * Math.PI * r;
  const f = goal > 0 ? Math.min(1.2, value / goal) : 0;
  const over = value > goal * 1.05;
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" style={{ stroke: 'rgba(var(--fg-rgb),.08)' }} strokeWidth="11" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          style={{ stroke: over ? 'var(--warn)' : 'var(--gold-2)', transition: 'stroke-dashoffset 1s cubic-bezier(.22,.8,.2,1)' }}
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(1, f))}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
        <div>
          <div className="serif num" style={{ fontSize: size / 4.6, lineHeight: 1 }}>{label}</div>
          <div className="muted tiny" style={{ marginTop: 4 }}>{sub}</div>
        </div>
      </div>
    </div>
  );
}

function MacroBar({ label, value, goal, color }: { label: string; value: number; goal: number; color: string }) {
  const f = goal > 0 ? Math.min(1, value / goal) : 0;
  return (
    <div style={{ minWidth: 0 }}>
      <div className="tiny muted">{label}</div>
      <div className="num" style={{ whiteSpace: 'nowrap', margin: '2px 0 6px' }}><b>{fmtInt(value)}</b><span className="muted small"> / {fmtInt(goal)} g</span></div>
      <div className="progress">
        <i style={{ width: `${f * 100}%`, background: color, color }} />
      </div>
    </div>
  );
}

/** Sinnvolle Standardmenge: größte typische Portion (nicht „1 TL“). */
function defaultPortion(f: Food): number {
  if (!f.portions.length) return 100;
  return Math.max(...f.portions.map((p) => p.g).filter((g) => g <= 400), f.portions[0].g);
}

const nf = (n: Nutrients) => `${fmtInt(n.kcal)} kcal · ${fmtKg(n.protein, 0)} g P`;

// ======================================================================== Hauptseite
export function NutritionScreen() {
  const s = useAppState();
  const db = useFoodDb();
  const t = useTargets(db);
  const [date, setDate] = useState(todayStr());
  // Nach Mitternacht (App lag im Hintergrund) automatisch auf den neuen Tag wechseln, wenn „heute“ angezeigt wurde
  const shown = useRef(todayStr());
  useEffect(() => {
    const check = () => {
      const now = todayStr();
      if (now !== shown.current) {
        setDate((d) => (d === shown.current ? now : d));
        shown.current = now;
      }
    };
    const id = setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  const [wizard, setWizard] = useState(false);
  const [addSlot, setAddSlot] = useState<MealSlot | null>(null);
  const [edit, setEdit] = useState<LogEntry | null>(null);
  const [plan, setPlan] = useState(false);
  const [saveSlot, setSaveSlot] = useState<MealSlot | null>(null);
  const today = todayStr();
  const entries = s.nutri.log.filter((e) => e.date === date);
  const total = sumEntries(entries, db.map);
  const water = s.nutri.water[date] ?? 0;
  const yesterday = shiftDate(date, -1);
  const yCount = s.nutri.log.filter((e) => e.date === yesterday).length;

  if (!s.nutri.profile || !t) {
    return (
      <div className="screen">
        <div className="header">
          <div>
            <h1>Ernährung</h1>
            <div className="sub">Kalorien, Makros, Ernährungsplan</div>
          </div>
          <CoinPill />
        </div>
        <div className="card glow">
          <Empty icon="flame" title="Dein Ziel zuerst" action={<button className="btn primary" onClick={() => setWizard(true)} data-testid="nutri-start">Ziel festlegen</button>}>
            In einer Minute berechnet LiftRank deinen Bedarf aus Alter, Größe, Gewicht, Alltag und Training und stellt dir einen Ernährungsplan zusammen.
          </Empty>
        </div>
        <GoalWizard open={wizard} onClose={() => setWizard(false)} />
      </div>
    );
  }
  // Tagesziel nach Tagesart: an Trainingstagen mehr (Kohlenhydrate), an vergangenen Tagen ohne Training etwas weniger.
  // Heute ohne (bisheriges) Training gilt der Wochenschnitt – wer später trainiert, bekommt den Aufschlag automatisch.
  const trained = s.workouts.some((w) => !w.deletedAt && w.endedAt && todayStr(new Date(w.startedAt)) === date);
  const tdk = t.targets.trainingDayKcal;
  const rdk = t.targets.restDayKcal;
  const dayKcal = trained ? tdk : date < today && tdk !== rdk ? rdk : t.targets.kcal;
  const dayType = trained && tdk !== t.targets.kcal ? 'Trainingstag' : dayKcal === rdk && rdk !== t.targets.kcal ? 'Ruhetag' : 'Tagesziel';
  const goal = { ...t.targets, kcal: dayKcal, carbs: Math.max(0, Math.round(t.targets.carbs + (dayKcal - t.targets.kcal) / 4)) };
  const remaining = Math.round(goal.kcal - total.kcal);

  return (
    <div className="screen">
      <div className="header">
        <div>
          <div className="sub">{date === today ? 'Heute' : fmtDate(new Date(date + 'T12:00:00').getTime())}</div>
          <h1>Ernährung</h1>
        </div>
        <CoinPill />
      </div>

      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <button className="icon-btn" onClick={() => setDate(shiftDate(date, -1))} aria-label="Vorheriger Tag"><Icon name="back" /></button>
        <button className="chip" style={{ padding: '8px 14px', fontSize: 14 }} onClick={() => setDate(today)}>{date === today ? 'Heute' : 'Zu heute'}</button>
        <button className="icon-btn" disabled={date >= today} onClick={() => setDate(shiftDate(date, 1))} aria-label="Nächster Tag"><Icon name="chevron" /></button>
      </div>

      <div className="card glow" data-testid="nutri-summary">
        <div className="row" style={{ gap: 16 }}>
          <Ring value={total.kcal} goal={goal.kcal} size={132} label={remaining >= 0 ? fmtInt(remaining) : `+${fmtInt(-remaining)}`} sub={remaining >= 0 ? 'kcal übrig' : 'kcal drüber'} />
          <div className="stack" style={{ flex: 1, gap: 12, minWidth: 0 }}>
            <div>
              <div className="muted tiny">Gegessen</div>
              <div className="num" style={{ fontWeight: 700, fontSize: 20 }}><AnimatedNumber value={total.kcal} /> <span className="muted small" style={{ fontWeight: 500 }}>kcal</span></div>
            </div>
            <div>
              <div className="muted tiny" data-testid="day-type">{dayType}{dayType !== 'Tagesziel' ? ` (${dayKcal > t.targets.kcal ? '+' : '−'}${fmtInt(Math.abs(dayKcal - t.targets.kcal))})` : ''}</div>
              <div className="num" style={{ fontWeight: 700, fontSize: 20 }}>{fmtInt(goal.kcal)} <span className="muted small" style={{ fontWeight: 500 }}>kcal</span></div>
            </div>
          </div>
        </div>
        <div className="macro-grid mt">
          <MacroBar label="Protein" value={total.protein} goal={goal.protein} color="var(--gold-2)" />
          <MacroBar label="Kohlenh." value={total.carbs} goal={goal.carbs} color="#5fd6c9" />
          <MacroBar label="Fett" value={total.fat} goal={goal.fat} color="#ff9a6b" />
        </div>
        <div className="row wrap mt" style={{ gap: 6 }}>
          <span className="chip">Ballaststoffe {fmtInt(total.fiber)}/{goal.fiber} g</span>
          <span className="chip">Zucker {fmtInt(total.sugar)} g</span>
          {t.adaptive.confidence > 0 && <span className="chip accent">Ziel angepasst an deinen Verbrauch</span>}
        </div>
      </div>

      <div className="card mt">
        <div className="spread">
          <div>
            <div style={{ fontWeight: 650 }}>Wasser</div>
            <div className="muted small num">{(water / 1000).toFixed(2).replace('.', ',')} / {(goal.waterMl / 1000).toFixed(1).replace('.', ',')} l</div>
          </div>
          <div className="row">
            <button className="icon-btn" style={{ background: 'var(--surface-2)' }} onClick={() => addWater(date, -250)} aria-label="250 ml weniger" disabled={water <= 0}><Icon name="minus" /></button>
            <button className="btn sm primary" onClick={() => { haptic(); addWater(date, 250); }} data-testid="water-add">+ 250 ml</button>
          </div>
        </div>
        <div className="row mt" style={{ gap: 4 }} aria-hidden="true">
          {Array.from({ length: Math.ceil(goal.waterMl / 250) }, (_, i) => (
            <i key={i} style={{ flex: 1, height: 8, borderRadius: 4, background: i < water / 250 ? '#7cc4ff' : 'rgba(var(--fg-rgb),.08)', transition: 'background .3s' }} />
          ))}
        </div>
      </div>

      {MEAL_SLOTS.map((slot) => {
        const list = entries.filter((e) => e.slot === slot.id);
        const sum = sumEntries(list, db.map);
        const share = slotShares(s.nutri.profile!.mealsPerDay).filter((x) => x.slot === slot.id).reduce((a, x) => a + x.share, 0);
        return (
          <div key={slot.id}>
            <div className="section-title">
              {slot.label}
              <button onClick={() => setAddSlot(slot.id)} data-testid={`add-${slot.id}`}>+ Hinzufügen</button>
            </div>
            <div className="card flush list">
              {list.length === 0 && (
                <button className="list-item muted" onClick={() => setAddSlot(slot.id)}>
                  <Icon name="plus" className="chev" />
                  <div className="grow small">{share ? `Ziel etwa ${fmtInt(goal.kcal * share)} kcal` : 'Noch nichts eingetragen'}</div>
                </button>
              )}
              {list.map((e) => {
                const f = e.food ?? db.map.get(e.foodId);
                const n = entryNutrients(e, db.map);
                return (
                  <button key={e.id} className="list-item" onClick={() => setEdit(e)}>
                    <div className="grow">
                      <div className="title">{e.quick ? e.quick.label : f?.name ?? 'Unbekannt'}</div>
                      <div className="meta">{e.quick ? 'Schnell-Eintrag' : `${fmtKg(e.g, 0)} ${f?.unit ?? 'g'}`} · {fmtKg(n.protein, 0)} g Protein</div>
                    </div>
                    <b className="num">{fmtInt(n.kcal)}</b>
                  </button>
                );
              })}
              {list.length > 0 && (
                <div className="list-item" style={{ minHeight: 40 }}>
                  <div className="grow tiny muted">Summe</div>
                  <span className="small num">{nf(sum)}</span>
                </div>
              )}
              {list.length > 0 && (
                <button className="list-item" style={{ minHeight: 44 }} onClick={() => setSaveSlot(slot.id)} data-testid={`save-meal-${slot.id}`}>
                  <Icon name="plus" className="chev" />
                  <div className="grow small" style={{ color: 'var(--gold-2)' }}>Als Mahlzeit speichern</div>
                </button>
              )}
            </div>
          </div>
        );
      })}

      {entries.length === 0 && yCount > 0 && (
        <button className="btn block mt" onClick={() => toast(`${copyEntries(yesterday, date)} Einträge von gestern übernommen`)}>
          <Icon name="calendar" /> Gestern wiederholen ({yCount} Einträge)
        </button>
      )}

      <PlanToday date={date} onOpen={() => setPlan(true)} />
      <WeekReport t={t} />

      <div className="row mt2" style={{ gap: 10 }}>
        <button className="btn block" onClick={() => setWizard(true)}><Icon name="edit" /> Ziel ändern</button>
        <button className="btn block" onClick={() => setPlan(true)} data-testid="open-plan"><Icon name="calendar" /> Wochenplan</button>
      </div>
      <p className="tiny faint center mt2">Richtwerte, keine Ernährungsberatung. Lebensmittel: eigene Datenbank (USDA-/Tabellen-Mittelwerte) und Open Food Facts (ODbL).</p>

      <GoalWizard open={wizard} onClose={() => setWizard(false)} />
      <FoodSearch slot={addSlot} date={date} onClose={() => setAddSlot(null)} />
      <EntryEditor entry={edit} onClose={() => setEdit(null)} />
      <SaveMealSheet slot={saveSlot} entries={saveSlot ? entries.filter((e) => e.slot === saveSlot) : []} onClose={() => setSaveSlot(null)} />
      <PlanSheet open={plan} onClose={() => setPlan(false)} />
    </div>
  );
}

// ======================================================================== Wochenbericht
function WeekReport({ t }: { t: NonNullable<ReturnType<typeof useTargets>> }) {
  const s = useAppState();
  const db = useFoodDb();
  const today = todayStr();
  const days = Array.from({ length: 7 }, (_, i) => shiftDate(today, -1 - i));
  const per = days.map((d) => sumEntries(s.nutri.log.filter((e) => e.date === d), db.map)).filter((n) => n.kcal > 0);
  const avg = per.length ? per.reduce((a, n) => a + n.kcal, 0) / per.length : 0;
  const avgP = per.length ? per.reduce((a, n) => a + n.protein, 0) / per.length : 0;
  const trend = weightTrend(s.bodyweights.filter((b) => !b.deletedAt), today);
  const tNow = trend.get(today);
  const tWeek = trend.get(shiftDate(today, -7));
  const a = t.adaptive;
  return (
    <>
      <div className="section-title">Wochenbericht</div>
      <div className="card" data-testid="week-report">
        <div className="grid3">
          <div className="kpi"><div className="v num">{per.length ? fmtInt(avg) : '–'}</div><div className="l">Ø kcal ({per.length} Tage)</div></div>
          <div className="kpi"><div className="v num">{per.length ? fmtInt(avgP) : '–'}</div><div className="l">Ø Protein (g)</div></div>
          <div className="kpi"><div className="v num">{tNow != null && tWeek != null ? `${tNow - tWeek >= 0 ? '+' : ''}${fmtKg(tNow - tWeek, 2)}` : '–'}</div><div className="l">Trend kg / Woche</div></div>
        </div>
        <div className="small muted mt">
          {a.observed != null ? (
            <>Dein gemessener Verbrauch liegt bei etwa <b style={{ color: 'var(--text)' }}>{fmtInt(a.observed)} kcal</b> (Formel: {fmtInt(t.formula)}). Das Ziel nutzt eine Mischung daraus – Sicherheit {Math.round(a.confidence * 100)} %.</>
          ) : (
            <>Logge an mindestens 10 Tagen und wiege dich über zwei Wochen mindestens 8-mal (am besten morgens), dann misst LiftRank deinen echten Verbrauch und passt das Ziel automatisch an ({a.loggedDays}/10 Tage, {a.weighIns}/8 Wiegungen).</>
          )}
        </div>
        {t.targets.notes.map((n) => <div key={n} className="banner mt" style={{ marginBottom: 0 }}><Icon name="info" /><div className="grow small">{n}</div></div>)}
      </div>
    </>
  );
}

// ======================================================================== Suche & Eintragen
/** „Wie gestern“ und gespeicherte Mahlzeiten – oben im Hinzufügen-Blatt */
function MealShortcuts({ date, slot, showSaved, onDone }: { date: string; slot: MealSlot; showSaved: boolean; onDone: () => void }) {
  const s = useAppState();
  const db = useFoodDb();
  const yesterday = shiftDate(date, -1);
  const yList = s.nutri.log.filter((e) => e.date === yesterday && e.slot === slot);
  const meals = s.nutri.meals ?? [];
  const kcalOf = (items: Pick<LogEntry, 'foodId' | 'g' | 'food' | 'quick'>[]) => Math.round(items.reduce((a, it) => a + entryNutrients(it as LogEntry, db.map).kcal, 0));
  const names = (items: Pick<LogEntry, 'foodId' | 'g' | 'food' | 'quick'>[]) => items.map((it) => it.quick?.label ?? (it.food ?? db.map.get(it.foodId))?.name ?? '?').map((n) => n.split(',')[0]).join(', ');
  if (!yList.length && !showSaved) return null;
  return (
    <div className="card flush list mt" data-testid="meal-shortcuts">
      {yList.length > 0 && (
        <button className="list-item" data-testid="like-yesterday" onClick={() => { haptic('success'); toast(`${copyEntries(yesterday, date, slot)} Einträge wie gestern eingetragen`); onDone(); }}>
          <div className="grow">
            <div className="title">Wie gestern</div>
            <div className="meta" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{fmtInt(kcalOf(yList))} kcal · {names(yList)}</div>
          </div>
          <Icon name="calendar" className="chev" />
        </button>
      )}
      {showSaved && meals.map((m) => (
        <div key={m.id} className="list-item" style={{ gap: 6 }}>
          <button className="grow" style={{ background: 'none', border: 0, padding: 0, textAlign: 'left', color: 'inherit', font: 'inherit', minWidth: 0 }} data-testid={`meal-${m.id}`} onClick={() => { haptic('success'); toast(`„${m.name}“ eingetragen (${logMeal(date, slot, m.id)} Einträge)`); onDone(); }}>
            <div className="title">{m.name}</div>
            <div className="meta" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{fmtInt(kcalOf(m.items))} kcal · {names(m.items)}</div>
          </button>
          <button className="icon-btn" aria-label={`„${m.name}“ löschen`} onClick={() => { deleteMeal(m.id); toast('Mahlzeit gelöscht'); }}><Icon name="trash" size={18} /></button>
        </div>
      ))}
      {showSaved && !meals.length && (
        <div className="list-item muted small">Noch keine gespeicherten Mahlzeiten. Trag eine Mahlzeit ein und tippe in der Übersicht auf „Als Mahlzeit speichern“ – danach reicht ein Tipp.</div>
      )}
    </div>
  );
}

function SaveMealSheet({ slot, entries, onClose }: { slot: MealSlot | null; entries: LogEntry[]; onClose: () => void }) {
  const [name, setName] = useState('');
  useEffect(() => {
    if (slot) setName(slot === 'snack' ? 'Mein Snack' : `Mein ${slotLabel(slot)}`);
  }, [slot]);
  const save = () => {
    const m = saveMeal(name, entries);
    if (m) {
      haptic('success');
      toast(`„${m.name}“ gespeichert`);
      onClose();
    }
  };
  return (
    <Sheet open={!!slot} onClose={onClose} title="Als Mahlzeit speichern">
      <p className="muted small" style={{ marginTop: 0 }}>{entries.length} {entries.length === 1 ? 'Eintrag' : 'Einträge'}. Du findest sie danach beim Hinzufügen unter „Mahlzeiten“.</p>
      <label className="field">
        <span>Name</span>
        <input className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} data-testid="meal-name" />
      </label>
      <button className="btn primary block mt" disabled={!name.trim()} onClick={save} data-testid="meal-save">Speichern</button>
    </Sheet>
  );
}

function FoodRow({ f, onPick }: { f: Food; onPick: (f: Food) => void }) {
  return (
    <button className="list-item" onClick={() => onPick(f)} data-testid={`food-${f.id}`}>
      <div className="grow">
        <div className="title">{f.name}{f.brand ? <span className="muted"> · {f.brand}</span> : null}</div>
        <div className="meta">{fmtInt(f.kcal)} kcal/100 {f.unit ?? 'g'} · P {fmtKg(f.protein, 1)} · KH {fmtKg(f.carbs, 1)} · F {fmtKg(f.fat, 1)}{f.barcode ? ' · Online' : f.custom ? ' · Eigenes' : ''}</div>
      </div>
      <Icon name="plus" className="chev" />
    </button>
  );
}

function FoodSearch({ slot, date, onClose }: { slot: MealSlot | null; date: string; onClose: () => void }) {
  const s = useAppState();
  const db = useFoodDb();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<FoodCategory | ''>('');
  const [tab, setTab] = useState<'zuletzt' | 'favoriten' | 'mahlzeiten' | 'alle'>('zuletzt');
  const [picked, setPicked] = useState<Food | null>(null);
  const [online, setOnline] = useState<{ loading: boolean; items: Food[]; error?: string } | null>(null);
  const [mode, setMode] = useState<'search' | 'quick' | 'custom' | 'barcode'>('search');
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (slot) {
      setQ('');
      setOnline(null);
      setMode('search');
      setTimeout(() => inputRef.current?.focus(), 350);
    }
  }, [slot]);

  const recentIds = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (let i = s.nutri.log.length - 1; i >= 0 && out.length < 20; i--) {
      const e = s.nutri.log[i];
      if (e.quick || seen.has(e.foodId)) continue;
      seen.add(e.foodId);
      out.push(e.foodId);
    }
    return out;
  }, [s.nutri.log]);
  const boost = useMemo(() => new Set([...recentIds, ...s.nutri.favorites]), [recentIds, s.nutri.favorites]);
  const results = q.trim() || cat ? searchFoods(db.index, q, { boost, limit: 50, category: cat || undefined }) : [];
  const list = q.trim() || cat ? results : tab === 'zuletzt' ? recentIds.map((id) => db.map.get(id)).filter(Boolean) as Food[] : tab === 'favoriten' ? s.nutri.favorites.map((id) => db.map.get(id)).filter(Boolean) as Food[] : db.foods.slice(0, 60);

  const searchOnline = async () => {
    if (!navigator.onLine) return setOnline({ loading: false, items: [], error: 'Du bist offline. Die Online-Suche braucht Internet.' });
    setOnline({ loading: true, items: [] });
    try {
      setOnline({ loading: false, items: await offSearch(q.trim()) });
    } catch {
      setOnline({ loading: false, items: [], error: 'Open Food Facts ist gerade nicht erreichbar. Versuch es später noch einmal.' });
    }
  };

  return (
    <>
      <Sheet open={!!slot && !picked} onClose={onClose} title={slot ? `${slotLabel(slot)} hinzufügen` : ''} wide tall>
        {mode === 'search' && (
          <>
            <div style={{ position: 'relative' }}>
              <input ref={inputRef} className="input" placeholder={db.ready ? `In ${db.foods.length} Lebensmitteln suchen …` : 'Lädt …'} value={q} onChange={(e) => { setQ(e.target.value); setOnline(null); }} style={{ paddingLeft: 42 }} data-testid="food-search" aria-label="Lebensmittel suchen" />
              <span style={{ position: 'absolute', left: 14, top: 15, color: 'var(--faint)' }}><Icon name="search" size={20} /></span>
            </div>
            <div className="row" style={{ gap: 6, overflowX: 'auto', padding: '10px 0 2px', scrollbarWidth: 'none' }}>
              <button className={'chip' + (!cat ? ' accent' : '')} style={{ padding: '7px 12px' }} onClick={() => setCat('')}>Alle</button>
              {(Object.keys(FOOD_CATEGORY_LABEL) as FoodCategory[]).map((c) => (
                <button key={c} className={'chip' + (cat === c ? ' accent' : '')} style={{ padding: '7px 12px' }} onClick={() => setCat(cat === c ? '' : c)}>{FOOD_CATEGORY_LABEL[c]}</button>
              ))}
            </div>
            {!q.trim() && !cat && (
              <div className="mt">
                <Segmented value={tab} onChange={setTab} options={[{ value: 'zuletzt', label: 'Zuletzt' }, { value: 'favoriten', label: 'Favoriten' }, { value: 'mahlzeiten', label: 'Mahlzeiten' }, { value: 'alle', label: 'Alle' }]} />
              </div>
            )}
            <div className="grid2 mt">
              <button className="btn sm" onClick={() => setMode('quick')}><Icon name="flame" /> Nur kcal</button>
              <button className="btn sm" onClick={() => setMode('barcode')} data-testid="barcode-mode"><Icon name="list" /> Barcode</button>
            </div>
            {!q.trim() && !cat && slot && (tab === 'zuletzt' || tab === 'mahlzeiten') && (
              <MealShortcuts date={date} slot={slot} showSaved={tab === 'mahlzeiten'} onDone={onClose} />
            )}
            {(q.trim() || cat || tab !== 'mahlzeiten') && <div className="card flush list mt">
              {list.length === 0 && (
                <div className="list-item muted small">
                  {q.trim() ? 'Nichts in der Offline-Datenbank gefunden.' : tab === 'favoriten' ? 'Markiere Lebensmittel mit dem Stern, dann erscheinen sie hier.' : 'Noch nichts eingetragen – such oben nach einem Lebensmittel.'}
                </div>
              )}
              {list.map((f) => <FoodRow key={f.id} f={f} onPick={setPicked} />)}
            </div>}
            {q.trim().length >= 3 && (
              <div className="mt">
                {!online && <button className="btn block" onClick={searchOnline} data-testid="off-search"><Icon name="search" /> Markenprodukte online suchen (Open Food Facts)</button>}
                {online?.loading && <div className="muted small center">Suche bei Open Food Facts …</div>}
                {online?.error && <div className="banner warn"><Icon name="alert" /><div className="grow small">{online.error}</div></div>}
                {online && !online.loading && !online.error && (
                  <>
                    <div className="section-title">Online gefunden</div>
                    <div className="card flush list">
                      {online.items.length === 0 && <div className="list-item muted small">Keine Produkte gefunden.</div>}
                      {online.items.map((f) => <FoodRow key={f.id} f={f} onPick={setPicked} />)}
                    </div>
                  </>
                )}
              </div>
            )}
            <button className="btn ghost block mt" onClick={() => setMode('custom')}><Icon name="plus" /> Eigenes Lebensmittel anlegen</button>
          </>
        )}
        {mode === 'quick' && slot && <QuickAdd onDone={(q) => { logQuick(date, slot, q); toast('Eingetragen'); onClose(); }} onBack={() => setMode('search')} />}
        {mode === 'custom' && <CustomFood initialName={q} onDone={(f) => { saveCustomFood(f); setPicked(f); setMode('search'); }} onBack={() => setMode('search')} />}
        {mode === 'barcode' && <BarcodeEntry onFound={(f) => { setPicked(f); setMode('search'); }} onBack={() => setMode('search')} />}
      </Sheet>
      <AmountSheet
        food={picked}
        slot={slot ?? 'snack'}
        onClose={() => setPicked(null)}
        onSave={(g, sl) => {
          if (!picked) return;
          if (picked.barcode && !s.nutri.custom.some((c) => c.id === picked.id)) saveCustomFood(picked);
          logFood(date, sl, picked, g);
          haptic('success');
          toast(`${picked.name} eingetragen`);
          setPicked(null);
          onClose();
        }}
      />
    </>
  );
}

function AmountSheet({ food, slot, initialG, onClose, onSave, onDelete }: { food: Food | null; slot: MealSlot; initialG?: number; onClose: () => void; onSave: (g: number, slot: MealSlot) => void; onDelete?: () => void }) {
  const s = useAppState();
  const [g, setG] = useState<number | null>(100);
  const [sl, setSl] = useState<MealSlot>(slot);
  useEffect(() => {
    if (food) {
      setG(initialG ?? defaultPortion(food));
      setSl(slot);
    }
  }, [food, initialG, slot]);
  if (!food) return null;
  const n = nutrientsFor(food, g ?? 0);
  const fav = s.nutri.favorites.includes(food.id);
  return (
    <Sheet open={!!food} onClose={onClose} title={food.name}>
      <div className="stack">
        <div className="spread">
          <div className="muted small">{food.brand ? food.brand + ' · ' : ''}{fmtInt(food.kcal)} kcal je 100 {food.unit ?? 'g'} · {fmtKg(proteinDensity(food), 1)} g Protein pro 100 kcal</div>
          <button className="icon-btn" onClick={() => toggleFavorite(food.id)} aria-label={fav ? 'Aus Favoriten entfernen' : 'Zu Favoriten'} style={{ color: fav ? 'var(--gold-2)' : undefined }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill={fav ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9Z" /></svg>
          </button>
        </div>
        <div className="row wrap" style={{ gap: 6 }}>
          {food.portions.map((p) => (
            <button key={p.label} className={'chip' + (g === p.g ? ' accent' : '')} style={{ padding: '8px 12px', fontSize: 13 }} onClick={() => setG(p.g)}>{p.label}</button>
          ))}
          <button className={'chip' + (g === 100 ? ' accent' : '')} style={{ padding: '8px 12px', fontSize: 13 }} onClick={() => setG(100)}>100 {food.unit ?? 'g'}</button>
        </div>
        <div className="field">
          <span>Menge ({food.unit ?? 'g'})</span>
          <NumberField value={g} step={food.unit === 'ml' ? 50 : 10} min={0} max={5000} onChange={setG} ariaLabel="Menge" />
        </div>
        <div className="grid2">
          <div className="kpi"><div className="v num">{fmtInt(n.kcal)}</div><div className="l">kcal</div></div>
          <div className="kpi"><div className="v num">{fmtKg(n.protein, 1)} g</div><div className="l">Protein</div></div>
          <div className="kpi"><div className="v num">{fmtKg(n.carbs, 1)} g</div><div className="l">Kohlenhydrate</div></div>
          <div className="kpi"><div className="v num">{fmtKg(n.fat, 1)} g</div><div className="l">Fett</div></div>
        </div>
        <Segmented value={sl} onChange={setSl} options={MEAL_SLOTS.map((m) => ({ value: m.id, label: m.id === 'fruehstueck' ? 'Früh' : m.id === 'mittag' ? 'Mittag' : m.id === 'abend' ? 'Abend' : 'Snack' }))} label="Mahlzeit" />
        <button className="btn primary block" disabled={!g || g <= 0} onClick={() => onSave(g!, sl)} data-testid="amount-save">
          <Icon name="check" /> {onDelete ? 'Speichern' : 'Eintragen'}
        </button>
        {onDelete && <button className="btn danger block" onClick={onDelete}><Icon name="trash" /> Löschen</button>}
      </div>
    </Sheet>
  );
}

function EntryEditor({ entry, onClose }: { entry: LogEntry | null; onClose: () => void }) {
  const db = useFoodDb();
  const food = entry && !entry.quick ? entry.food ?? db.map.get(entry.foodId) ?? null : null;
  const del = () => {
    if (!entry) return;
    const e = deleteLogEntry(entry.id);
    onClose();
    if (e) toast('Eintrag gelöscht', { label: 'Rückgängig', run: () => restoreLogEntry(e) }, 5000);
  };
  if (entry?.quick) {
    return (
      <Sheet open onClose={onClose} title={entry.quick.label}>
        <p className="muted">{entry.quick.kcal} kcal · {entry.quick.protein} g P · {entry.quick.carbs} g KH · {entry.quick.fat} g F</p>
        <button className="btn danger block" onClick={del}><Icon name="trash" /> Löschen</button>
      </Sheet>
    );
  }
  if (entry && !food) {
    // Lebensmittel nicht (mehr) in der Datenbank: wenigstens löschen können
    return (
      <Sheet open onClose={onClose} title="Unbekanntes Lebensmittel">
        <p className="muted small">Dieses Lebensmittel ist nicht mehr in der Datenbank (ID „{entry.foodId}“). Die Menge war {fmtKg(entry.g, 0)} g.</p>
        <button className="btn danger block" onClick={del}><Icon name="trash" /> Eintrag löschen</button>
      </Sheet>
    );
  }
  return <AmountSheet food={food} slot={entry?.slot ?? 'snack'} initialG={entry?.g} onClose={onClose} onSave={(g, sl) => { if (entry) updateLogEntry(entry.id, { g, slot: sl }); toast('Gespeichert'); onClose(); }} onDelete={del} />;
}

function QuickAdd({ onDone, onBack }: { onDone: (q: NonNullable<LogEntry['quick']>) => void; onBack: () => void }) {
  const [label, setLabel] = useState('');
  const [kcal, setKcal] = useState<number | null>(null);
  const [v, setV] = useState({ p: '', c: '', f: '' });
  const num = (x: string) => {
    const n = Number(x.replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };
  const field = (k: keyof typeof v, lbl: string) => (
    <label className="field"><span>{lbl}</span><input className="input num" inputMode="decimal" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value.replace(/[^0-9.,]/g, '') })} /></label>
  );
  return (
    <div className="stack">
      <button className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={onBack}><Icon name="back" /> Zurück</button>
      <label className="field"><span>Bezeichnung</span><input className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="z. B. Mensa-Essen" /></label>
      <div className="field"><span>Kalorien</span><NumberField value={kcal} step={50} min={0} max={5000} onChange={setKcal} ariaLabel="Kalorien" /></div>
      <div className="grid3">
        {field('p', 'Protein (g)')}
        {field('c', 'KH (g)')}
        {field('f', 'Fett (g)')}
      </div>
      <button className="btn primary block" disabled={!kcal} onClick={() => onDone({ label: label.trim() || 'Schnell-Eintrag', kcal: kcal ?? 0, protein: num(v.p), carbs: num(v.c), fat: num(v.f) })}>Eintragen</button>
    </div>
  );
}

function CustomFood({ initialName, onDone, onBack }: { initialName: string; onDone: (f: Food) => void; onBack: () => void }) {
  const [name, setName] = useState(initialName);
  const [v, setV] = useState({ kcal: '', protein: '', carbs: '', fat: '', portion: '' });
  const n = (x: string) => Number(x.replace(',', '.')) || 0;
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value });
  return (
    <div className="stack">
      <button className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={onBack}><Icon name="back" /> Zurück</button>
      <label className="field"><span>Name</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Omas Linsensuppe" /></label>
      <div className="muted small">Nährwerte pro 100 g (stehen auf der Verpackung):</div>
      <div className="grid2">
        {(['kcal', 'protein', 'carbs', 'fat'] as const).map((k) => (
          <label key={k} className="field"><span>{k === 'kcal' ? 'Kalorien' : k === 'protein' ? 'Protein (g)' : k === 'carbs' ? 'Kohlenhydrate (g)' : 'Fett (g)'}</span><input className="input num" inputMode="decimal" value={v[k]} onChange={set(k)} /></label>
        ))}
      </div>
      <label className="field"><span>Typische Portion in g (optional)</span><input className="input num" inputMode="decimal" value={v.portion} onChange={set('portion')} /></label>
      <button
        className="btn primary block"
        disabled={!name.trim() || !n(v.kcal)}
        onClick={() =>
          onDone({
            id: 'eigen-' + Date.now().toString(36),
            name: name.trim(),
            category: 'fertiggerichte',
            kcal: n(v.kcal),
            protein: n(v.protein),
            carbs: n(v.carbs),
            fat: n(v.fat),
            fiber: 0,
            portions: n(v.portion) ? [{ label: `1 Portion (${n(v.portion)} g)`, g: n(v.portion) }] : [{ label: '100 g', g: 100 }],
            tags: [],
            custom: true,
            source: 'Eigene Angabe',
          })
        }
      >
        Speichern und eintragen
      </button>
    </div>
  );
}

function BarcodeEntry({ onFound, onBack }: { onFound: (f: Food) => void; onBack: () => void }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [scan, setScan] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [handle, setHandle] = useState<ScannerHandle | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const photo = useRef<HTMLInputElement>(null);
  const lookup = async (c: string) => {
    setErr(null);
    if (!navigator.onLine) return setErr(`Code ${c} erkannt – aber du bist offline. Die Produktsuche braucht Internet; leg es sonst als eigenes Lebensmittel an.`);
    setBusy(true);
    try {
      const f = await offByBarcode(c);
      if (f) onFound(f);
      else setErr(`Code ${c} erkannt, aber Open Food Facts kennt das Produkt noch nicht. Leg es als eigenes Lebensmittel an.`);
    } catch (e) {
      setErr((e as Error).message.includes('Ziffern') ? (e as Error).message : 'Open Food Facts ist gerade nicht erreichbar.');
    } finally {
      setBusy(false);
    }
  };
  const found = (c: string) => {
    haptic('success');
    setCode(c);
    setScan(false);
    lookup(c);
  };
  useEffect(() => {
    if (!scan || !video.current) return;
    let h: ScannerHandle | null = null;
    let cancelled = false;
    startScanner(
      video.current,
      (r) => found(r.code),
      (msg) => {
        setErr(msg);
        setScan(false);
      },
    ).then((x) => {
      if (cancelled) x?.stop();
      else {
        h = x;
        setHandle(x);
      }
    });
    return () => {
      cancelled = true;
      h?.stop();
      setHandle(null);
      setTorchOn(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scan]);
  const fromPhoto = async (file: File | undefined) => {
    if (!file) return;
    setErr(null);
    setBusy(true);
    try {
      const r = await decodeImageFile(file);
      if (r) found(r.code);
      else setErr('Auf dem Foto wurde kein Barcode erkannt. Fotografiere ihn gerade, scharf und füllend – oder tippe die Nummer ein.');
    } finally {
      setBusy(false);
      if (photo.current) photo.current.value = '';
    }
  };
  return (
    <div className="stack">
      <button className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={onBack}><Icon name="back" /> Zurück</button>
      {scan ? (
        <div className="scan-view" data-testid="scan-view">
          <video ref={video} playsInline muted autoPlay />
          <div className="scan-frame" aria-hidden="true"><i /></div>
          <div className="scan-hint">Barcode waagerecht in den Rahmen halten</div>
          <div className="row scan-actions">
            {handle?.torch && (
              <button className="btn sm" onClick={() => { const v = !torchOn; setTorchOn(v); handle.torch!(v).catch(() => undefined); }} aria-pressed={torchOn}>
                <Icon name="spark" /> Licht {torchOn ? 'aus' : 'an'}
              </button>
            )}
            <button className="btn sm" onClick={() => setScan(false)}>Abbrechen</button>
          </div>
        </div>
      ) : (
        <div className="grid2">
          <button className="btn primary" disabled={!cameraSupported()} onClick={() => { setErr(null); setScan(true); }} data-testid="scan-start"><Icon name="search" /> Kamera</button>
          <button className="btn" onClick={() => photo.current?.click()} data-testid="scan-photo"><Icon name="plus" /> Foto</button>
        </div>
      )}
      <input ref={photo} type="file" accept="image/*" capture="environment" hidden onChange={(e) => fromPhoto(e.target.files?.[0])} data-testid="scan-file" />
      <label className="field"><span>Oder Nummer eintippen</span><input className="input num" inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="z. B. 4008400401621" data-testid="barcode-input" /></label>
      <button className="btn block" disabled={busy || code.length < 8} onClick={() => lookup(code)}>{busy ? 'Suche …' : 'Produkt suchen'}</button>
      {err && <div className="banner warn"><Icon name="alert" /><div className="grow small">{err}</div></div>}
      <div className="tiny faint">Scannt EAN-13, EAN-8, UPC-A und UPC-E – auch auf dem iPhone. Produktdaten: Open Food Facts (Open Database License).</div>
    </div>
  );
}

// ======================================================================== Ziel-Assistent
const GOALS: { value: Goal; label: string; desc: string }[] = [
  { value: 'aufbauen', label: 'Muskeln aufbauen', desc: 'Leichter Überschuss, Gewicht steigt langsam' },
  { value: 'halten', label: 'Gewicht halten', desc: 'Stärker werden, Gewicht bleibt' },
  { value: 'abnehmen', label: 'Abnehmen', desc: 'Leichtes Defizit, Muskeln erhalten' },
];
const DIETS: { value: DietType; label: string }[] = [
  { value: 'alles', label: 'Alles' },
  { value: 'pescetarisch', label: 'Pescetarisch' },
  { value: 'vegetarisch', label: 'Vegetarisch' },
  { value: 'vegan', label: 'Vegan' },
];
const EXCLUDES: { value: FoodTag; label: string }[] = [
  { value: 'nuss', label: 'Ohne Nüsse' },
  { value: 'schwein', label: 'Ohne Schwein' },
  { value: 'fisch', label: 'Ohne Fisch' },
  { value: 'ei', label: 'Ohne Ei' },
  { value: 'soja', label: 'Ohne Soja' },
];

function GoalWizard({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useAppState();
  const [step, setStep] = useState(0);
  const [p, setP] = useState<NutritionProfile>(s.nutri.profile ?? defaultNutritionProfile());
  const [height, setHeight] = useState<number | null>(s.profile.heightCm ?? null);
  const [weight, setWeight] = useState<number | null>(bodyweightAt(s.bodyweights, s.profile.bodyweightKg, Date.now()).known ? bodyweightAt(s.bodyweights, s.profile.bodyweightKg, Date.now()).kg : null);
  useEffect(() => {
    if (open) {
      setStep(0);
      setP(s.nutri.profile ?? defaultNutritionProfile());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const [birth, setBirth] = useState<string>(s.profile.birthDate ?? '');
  const age = ageAt(birth || undefined, Date.now());
  const body: Body | null = height && weight && age != null ? { age, heightCm: height, weightKg: weight, bodyFatPct: p.bodyFatPct ?? null } : null;
  const t: Targets | null = body ? computeTargets(body, p) : null;
  const minW = height ? minHealthyWeight(height) : 0;
  const steps = 5;
  const set = (patch: Partial<NutritionProfile>) => setP({ ...p, ...patch });

  const finish = () => {
    if (!body || !t) return;
    if (height !== s.profile.heightCm || birth !== (s.profile.birthDate ?? '')) updateProfile({ heightCm: height!, ...(birth ? { birthDate: birth } : {}) });
    // Zielgewicht nie unter einem gesunden Gewicht speichern
    const tw = p.targetWeightKg != null && p.goal === 'abnehmen' ? Math.max(p.targetWeightKg, Math.ceil(minW * 2) / 2) : p.targetWeightKg;
    const known = bodyweightAt(s.bodyweights, s.profile.bodyweightKg, Date.now());
    if (!known.known || Math.abs(known.kg - weight!) > 0.05) addBodyweight(todayStr(), weight!);
    setNutritionProfile({ ...p, targetWeightKg: tw ?? null, rateKgPerWeek: t.rateKgPerWeek, waterGoalMl: t.waterMl });
    haptic('success');
    toast('Ziel gespeichert');
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Dein Ernährungsziel" wide>
      <div className="onb" style={{ minHeight: 0, padding: 0 }}>
        <div className="steps" style={{ marginBottom: 18 }}>{Array.from({ length: steps }, (_, i) => <i key={i} className={i <= step ? 'on' : ''} />)}</div>
        {step === 0 && (
          <div className="stack">
            <div className="muted small">Was möchtest du erreichen?</div>
            {GOALS.map((g) => (
              <button key={g.value} className={'opt' + (p.goal === g.value ? ' on' : '')} onClick={() => set({ goal: g.value, rateKgPerWeek: g.value === 'abnehmen' ? -0.4 : g.value === 'aufbauen' ? 0.25 : 0, proteinPerKg: DEFAULT_PROTEIN_PER_KG[g.value] })} data-testid={`goal-${g.value}`}>
                <span className="radio" />
                <span><b>{g.label}</b><span className="muted small" style={{ display: 'block' }}>{g.desc}</span></span>
              </button>
            ))}
          </div>
        )}
        {step === 1 && (
          <div className="stack">
            {!s.profile.birthDate && (
              <label className="field">
                <span>Geburtsdatum (für den Bedarf nach Alter)</span>
                <input className="input" type="date" value={birth} max={todayStr()} onChange={(e) => setBirth(e.target.value)} data-testid="wizard-birth" />
              </label>
            )}
            <div className="grid2">
              <div className="field"><span>Größe (cm)</span><NumberField value={height} step={1} min={130} max={220} onChange={setHeight} ariaLabel="Größe" placeholder="180" /></div>
              <div className="field"><span>Gewicht (kg)</span><NumberField value={weight} step={0.5} min={35} max={200} onChange={setWeight} ariaLabel="Gewicht" placeholder="70" /></div>
            </div>
            <div className="field">
              <span>Körperfettanteil (KFA, %, optional)</span>
              <NumberField value={p.bodyFatPct ?? null} step={0.5} min={4} max={50} onChange={(v) => set({ bodyFatPct: v })} ariaLabel="Körperfettanteil" placeholder="z. B. 15" />
              <small className="muted">Von Körperfettwaage, Caliper oder DEXA. Macht das Proteinziel genauer{age != null && age >= 19 ? ' und fließt in den Grundumsatz ein (Katch-McArdle)' : ''}. Leer lassen, wenn unbekannt.</small>
            </div>
            {p.goal !== 'halten' && (
              <>
                <div className="field">
                  <span>Zielgewicht (kg, optional)</span>
                  <NumberField value={p.targetWeightKg ?? null} step={0.5} min={minW || 35} max={200} onChange={(v) => set({ targetWeightKg: v })} ariaLabel="Zielgewicht" />
                  {p.targetWeightKg != null && minW && p.targetWeightKg < minW && <small style={{ color: 'var(--warn)' }}>Unter {fmtKg(minW)} kg wäre dein BMI unter 18,5 – LiftRank plant nur bis zu einem gesunden Gewicht.</small>}
                </div>
                <div className="field">
                  <span>Tempo pro Woche</span>
                  <Segmented
                    value={String(Math.abs(p.rateKgPerWeek))}
                    onChange={(v) => set({ rateKgPerWeek: (p.goal === 'abnehmen' ? -1 : 1) * Number(v) })}
                    options={(p.goal === 'abnehmen' ? [0.25, 0.4, 0.5] : [0.15, 0.25, 0.5]).map((r) => ({ value: String(r), label: `${fmtKg(r, 2)} kg` }))}
                  />
                  {t?.notes[0] && <small className="muted">{t.notes[0]}</small>}
                </div>
                {body && p.targetWeightKg && t && etaWeeks(body.weightKg, Math.max(p.targetWeightKg, minW), t.rateKgPerWeek) && (
                  <div className="banner" style={{ marginBottom: 0 }}><Icon name="calendar" /><div className="grow small">Ziel voraussichtlich in <b>{etaWeeks(body.weightKg, Math.max(p.targetWeightKg, minW), t.rateKgPerWeek)} Wochen</b>.</div></div>
                )}
              </>
            )}
            {age != null && isMinor(age) && p.goal === 'abnehmen' && <div className="banner warn" style={{ marginBottom: 0 }}><Icon name="info" /><div className="grow small">Du wächst noch: LiftRank begrenzt das Tempo auf höchstens 0,5 kg pro Woche. Sprich dein Ziel am besten mit deinen Eltern oder deiner Ärztin bzw. deinem Arzt ab.</div></div>}
          </div>
        )}
        {step === 2 && (
          <div className="stack">
            <div className="muted small">Wie aktiv ist dein Alltag – ohne Training?</div>
            {ACTIVITY_LEVELS.map((l) => (
              <button key={l.id} className={'opt' + (Math.abs(p.pal - l.pal) < 0.01 ? ' on' : '')} onClick={() => set({ pal: l.pal })}>
                <span className="radio" />
                <span><b>{l.label}</b><span className="muted small" style={{ display: 'block' }}>{l.example}</span></span>
              </button>
            ))}
            <div className="field">
              <span>Krafttraining pro Woche</span>
              <Segmented value={String(p.trainingDaysPerWeek)} onChange={(v) => set({ trainingDaysPerWeek: Number(v) })} options={[0, 1, 2, 3, 4, 5, 6].map((n) => ({ value: String(n), label: String(n) }))} />
            </div>
          </div>
        )}
        {step === 3 && (
          <div className="stack">
            <div className="field"><span>Ernährungsform</span><Segmented value={p.diet} onChange={(v) => set({ diet: v })} options={DIETS} /></div>
            <Switch on={p.lactoseFree} onChange={(v) => set({ lactoseFree: v })} label="Laktosefrei" />
            <Switch on={p.glutenFree} onChange={(v) => set({ glutenFree: v })} label="Glutenfrei" />
            <div className="row wrap" style={{ gap: 6 }}>
              {EXCLUDES.map((x) => {
                const on = p.exclude.includes(x.value);
                return <button key={x.value} className={'chip' + (on ? ' accent' : '')} style={{ padding: '8px 13px', fontSize: 13 }} onClick={() => set({ exclude: on ? p.exclude.filter((e) => e !== x.value) : [...p.exclude, x.value] })}>{x.label}</button>;
              })}
            </div>
            <div className="field"><span>Mahlzeiten pro Tag</span><Segmented value={String(p.mealsPerDay)} onChange={(v) => set({ mealsPerDay: Number(v) as 3 | 4 | 5 })} options={[{ value: '3', label: '3' }, { value: '4', label: '4 (mit Snack)' }, { value: '5', label: '5' }]} /></div>
          </div>
        )}
        {step === 4 && t && body && (
          <div className="stack" data-testid="wizard-result">
            <div className="center">
              <div className="muted small">Dein Tagesziel</div>
              <div className="serif gold-text" style={{ fontSize: 56, lineHeight: 1 }}>{fmtInt(t.kcal)}</div>
              <div className="muted small">kcal · Verbrauch etwa {fmtInt(t.tdee)} kcal</div>
            </div>
            <div className="grid3">
              <div className="kpi"><div className="v num">{t.protein} g</div><div className="l">Protein ({fmtKg(t.protein / body.weightKg, 1)} g/kg)</div></div>
              <div className="kpi"><div className="v num">{t.carbs} g</div><div className="l">Kohlenhydrate</div></div>
              <div className="kpi"><div className="v num">{t.fat} g</div><div className="l">Fett</div></div>
            </div>
            <div className="small muted">
              Berechnet mit der {body.age < 19 ? 'IOM-Formel für Jugendliche' : p.bodyFatPct ? 'Mifflin-St-Jeor- und Katch-McArdle-Formel' : 'Mifflin-St-Jeor-Formel'} aus Alter ({body.age}), Größe, Gewicht und Alltag, plus etwa {fmtInt((3.5 * body.weightKg * p.trainingDaysPerWeek) / 7)} kcal pro Tag fürs Training.{' '}
              {p.goal === 'aufbauen' ? `Für +${fmtKg(t.rateKgPerWeek, 2)} kg pro Woche kommen ${fmtInt(t.kcal - t.tdee)} kcal dazu.` : p.goal === 'abnehmen' ? `Für ${fmtKg(t.rateKgPerWeek, 2)} kg pro Woche fehlen ${fmtInt(t.tdee - t.kcal)} kcal.` : ''} Nach zwei Wochen Tagebuch passt LiftRank das Ziel an deinen echten Verbrauch an.
            </div>
            {t.notes.map((n) => <div key={n} className="banner" style={{ marginBottom: 0 }}><Icon name="info" /><div className="grow small">{n}</div></div>)}
            {age != null && isMinor(age) && p.goal === 'abnehmen' && <div className="tiny muted">Wenn sich Essen oder Gewicht für dich belastend anfühlen: Das BIÖG-Beratungstelefon zu Essstörungen ist unter 0221 892031 erreichbar.</div>}
            <div className="tiny faint">Richtwerte, keine Ernährungsberatung.</div>
          </div>
        )}
        <div className="foot">
          {step > 0 && <button className="btn" onClick={() => setStep(step - 1)}><Icon name="back" /> Zurück</button>}
          {step < steps - 1 ? (
            <button className="btn primary" disabled={step === 1 && !body} onClick={() => setStep(step + 1)} data-testid="wizard-next">Weiter</button>
          ) : (
            <button className="btn primary" onClick={finish} data-testid="wizard-finish">Ziel speichern</button>
          )}
        </div>
      </div>
    </Sheet>
  );
}

// ======================================================================== Ernährungsplan
function weekStartIso(iso: string): string {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return todayStr(d);
}

export function usePlan() {
  const s = useAppState();
  const db = useFoodDb();
  const t = useTargets(db);
  const ws = weekStartIso(todayStr());
  const r = useMemo(() => {
    if (!t || !db.ready || !db.meals.length) return null;
    const p = t.profile;
    const prefs = { diet: p.diet, exclude: p.exclude, lactoseFree: p.lactoseFree, glutenFree: p.glutenFree, mealsPerDay: p.mealsPerDay };
    // Tage mit Training bekommen das Trainingstag-Ziel (Mengen werden nur skaliert, die Gerichte bleiben)
    const trainedOn = new Set(s.workouts.filter((w) => !w.deletedAt && w.endedAt).map((w) => todayStr(new Date(w.startedAt))));
    const days = Array.from({ length: 7 }, (_, i) => {
      const date = shiftDate(ws, i);
      return { date, kcal: trainedOn.has(date) ? t.targets.trainingDayKcal : t.targets.kcal, protein: t.targets.protein };
    });
    const locked = s.nutri.plan?.weekStart === ws ? s.nutri.plan.locked : {};
    const week = planWeek(db.meals, db.map, days, prefs, ws, locked);
    const allowed = db.meals.filter((m) => templateAllowed(m, db.map, prefs));
    // Gewählte Gerichte festschreiben: spätere Ziel-Änderungen skalieren nur noch die Mengen
    const picks: Record<string, string> = {};
    week.forEach((d) => d.meals.forEach((m, i) => (picks[`${d.date}|${i}`] = m.templateId)));
    const stale = Object.keys(picks).some((k) => locked[k] !== picks[k]);
    return { week, ws, prefs, allowed, locked: stale ? { ...locked, ...picks } : locked, stale };
  }, [t, db.ready, db.meals, db.map, ws, s.nutri.plan, s.workouts]);
  const plan = r;
  useEffect(() => {
    if (plan?.stale) setPlanState({ weekStart: plan.ws, locked: plan.locked, checked: s.nutri.plan?.weekStart === plan.ws ? s.nutri.plan.checked : [] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan?.stale, plan?.locked]);
  return plan;
}

function PlanToday({ date, onOpen }: { date: string; onOpen: () => void }) {
  const plan = usePlan();
  const db = useFoodDb();
  const day = plan?.week.find((d) => d.date === date);
  if (!plan || !day) return null;
  return (
    <>
      <div className="section-title">
        Plan für {date === todayStr() ? 'heute' : 'diesen Tag'}
        <button onClick={onOpen}>Woche</button>
      </div>
      <div className="card flush list" data-testid="plan-today">
        {day.meals.map((m, i) => (
          <PlannedMealRow key={i} meal={m} date={date} foods={db.map} />
        ))}
        <div className="list-item" style={{ minHeight: 40 }}>
          <div className="grow tiny muted">Plan gesamt</div>
          <span className="small num">{nf(day.n)}</span>
        </div>
      </div>
    </>
  );
}

function PlannedMealRow({ meal, date, foods, onSwap }: { meal: PlannedDay['meals'][number]; date: string; foods: Map<string, Food>; onSwap?: () => void }) {
  const [open, setOpen] = useState(false);
  const logIt = () => {
    for (const it of meal.items) {
      const f = foods.get(it.foodId);
      if (f) logFood(date, meal.slot, f, it.g);
    }
    haptic('success');
    toast(`${meal.name} eingetragen`);
  };
  return (
    <div className="list-item" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
      <div className="row" style={{ gap: 10 }}>
        <button className="grow" style={{ textAlign: 'left', minWidth: 0 }} onClick={() => setOpen(!open)} aria-expanded={open}>
          <div className="tiny muted">{slotLabel(meal.slot)}{meal.prepMin ? ` · ${meal.prepMin} min` : ''}</div>
          <div className="title" style={{ whiteSpace: 'normal', overflow: 'visible', lineHeight: 1.25 }}>{meal.name}</div>
          <div className="meta">{nf(meal.n)}</div>
        </button>
        {onSwap && <button className="icon-btn" onClick={onSwap} aria-label="Mahlzeit tauschen" title="Tauschen"><Icon name="spark" /></button>}
        <button className="icon-btn" style={{ background: 'rgba(var(--acc-rgb),.16)', color: 'var(--accent)' }} onClick={logIt} data-testid="plan-log" aria-label={`${meal.name} als gegessen eintragen`} title="Eintragen"><Icon name="plus" /></button>
      </div>
      {open && (
        <div className="small" style={{ paddingLeft: 2 }}>
          {meal.steps?.length ? <ol className="muted" style={{ margin: '0 0 8px', paddingLeft: 18 }}>{meal.steps.map((st, i) => <li key={i} style={{ marginBottom: 3 }}>{st}</li>)}</ol> : null}
          {meal.items.map((it) => {
            const f = foods.get(it.foodId);
            return (
              <div key={it.foodId} className="spread" style={{ padding: '3px 0' }}>
                <span>{f?.name ?? it.foodId}</span>
                <span className="muted num">{fmtKg(it.g, 0)} {f?.unit ?? 'g'}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function PlanSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useAppState();
  const plan = usePlan();
  const db = useFoodDb();
  const [tab, setTab] = useState<'plan' | 'einkauf'>('plan');
  const [dayIdx, setDayIdx] = useState(() => (new Date().getDay() + 6) % 7);
  if (!plan) return <Sheet open={open} onClose={onClose} title="Wochenplan"><div className="muted">Plan wird vorbereitet …</div></Sheet>;
  const day = plan.week[dayIdx];
  const checked = s.nutri.plan?.weekStart === plan.ws ? s.nutri.plan.checked : [];
  const list = shoppingList(plan.week, db.map);
  const swap = (mealIdx: number) => {
    const m = day.meals[mealIdx];
    const pool = plan.allowed.filter((t) => t.slots.includes(m.slot) && !day.meals.some((x) => x.templateId === t.id));
    if (!pool.length) return toast('Keine weitere passende Mahlzeit gefunden');
    const cur = plan.allowed.findIndex((t) => t.id === m.templateId);
    const next = pool.find((t) => plan.allowed.indexOf(t) > cur) ?? pool[0];
    setPlanState({ weekStart: plan.ws, locked: { ...plan.locked, [`${day.date}|${mealIdx}`]: next.id }, checked });
    haptic();
  };
  const toggleItem = (id: string) => setPlanState({ weekStart: plan.ws, locked: plan.locked, checked: checked.includes(id) ? checked.filter((x) => x !== id) : [...checked, id] });
  const amount = (i: (typeof list)[number]) => (i.unit === 'ml' ? (i.g >= 1000 ? `${fmtKg(i.g / 1000, 1)} l` : `${fmtInt(i.g)} ml`) : i.g >= 1000 ? `${fmtKg(i.g / 1000, 1)} kg` : `${fmtInt(i.g)} g`);
  const text = list.map((i) => `• ${i.name}: ${amount(i)}`).join('\n');
  const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

  return (
    <Sheet open={open} onClose={onClose} title="Wochenplan" wide>
      <Segmented value={tab} onChange={setTab} options={[{ value: 'plan', label: 'Plan' }, { value: 'einkauf', label: 'Einkaufsliste' }]} />
      {tab === 'plan' ? (
        <>
          <div className="row mt" style={{ gap: 6 }}>
            {plan.week.map((d, i) => (
              <button key={d.date} className={'reward-day' + (i === dayIdx ? ' today' : '')} onClick={() => setDayIdx(i)} aria-pressed={i === dayIdx}>
                <span>{WD[i]}</span>
                <b className="num">{new Date(d.date + 'T12:00:00').getDate()}</b>
              </button>
            ))}
          </div>
          <div className="spread mt small"><span className="muted">Ziel {fmtInt(day.targetKcal)} kcal</span><span className="num">{nf(day.n)}</span></div>
          <div className="card flush list mt">
            {day.meals.map((m, i) => <PlannedMealRow key={i + m.templateId} meal={m} date={day.date} foods={db.map} onSwap={() => swap(i)} />)}
          </div>
          <p className="tiny faint mt">Tippe auf eine Mahlzeit für Rezept und Zutaten. ✦ tauscht sie gegen eine andere passende Mahlzeit, + trägt sie als gegessen ein. Mengen sind auf dein Ziel abgestimmt.</p>
        </>
      ) : (
        <>
          <div className="row mt" style={{ gap: 8 }}>
            <button className="btn sm" onClick={async () => { try { await navigator.clipboard.writeText(`Einkaufsliste LiftRank\n${text}`); toast('Liste kopiert'); } catch { toast('Kopieren nicht möglich'); } }}>Kopieren</button>
            {'share' in navigator && <button className="btn sm" onClick={() => navigator.share({ title: 'Einkaufsliste', text }).catch(() => undefined)}><Icon name="share" /> Teilen</button>}
          </div>
          {Object.entries(list.reduce<Record<string, typeof list>>((acc, i) => ((acc[i.category] ??= []).push(i), acc), {})).map(([cat, items]) => (
            <div key={cat}>
              <div className="section-title">{FOOD_CATEGORY_LABEL[cat as FoodCategory] ?? cat}</div>
              <div className="card flush list">
                {items.map((i) => (
                  <button key={i.foodId} className="list-item" onClick={() => toggleItem(i.foodId)} role="checkbox" aria-checked={checked.includes(i.foodId)}>
                    <span className={'check-btn' + (checked.includes(i.foodId) ? ' on' : '')} style={{ width: 30, height: 30, borderRadius: 9, animation: 'none' }}><Icon name="check" size={16} stroke={2.8} /></span>
                    <div className="grow"><div className="title" style={{ textDecoration: checked.includes(i.foodId) ? 'line-through' : undefined, opacity: checked.includes(i.foodId) ? 0.55 : 1 }}>{i.name}</div></div>
                    <span className="muted num small">{amount(i)}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </>
      )}
    </Sheet>
  );
}
