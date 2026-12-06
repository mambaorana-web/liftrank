import { useSyncExternalStore } from 'react';
import * as db from '../db/idb';
import { defaultProfile, ELO_CAPS, SEED_EQUIPMENT, SEED_EXERCISES, SEED_TEMPLATES } from '../data/seed';
import type { BodyweightEntry, Equipment, Exercise, Profile, Template, Workout, WorkoutExercise, WorkoutSet } from '../data/types';
import { applyClaim, MAX_FREEZES, type Reward, type StreakState } from '../rewards/schedule';
import { DEFAULT_LOGO, DEFAULT_THEME, item } from '../rewards/catalog';
import { todayStr } from '../ui/format';
import { scheduleRestEnd } from '../native/bridge';
import type { Food, LogEntry, MealSlot, NutritionProfile } from '../nutrition/types';
import { bodyweightAt, computeOverview } from '../ranking/engine';
import { defaultPhotoSettings, type AddPhotoResult, type NewPhotoInput, type PhotoBlobs, type PhotoSettings, type ProgressPhoto } from '../photos/types';
import { localDate, milestoneReached, photoCoinsFor, photoDays, photoFileName, purgeable } from '../photos/logic';
import { createZip, readZip } from '../ui/zip';
import type { CosmeticKind, FriendCard, FriendEntry, SocialProfile } from '../social/types';
import { buildMyCard, buildMyCardForShare, CardError, decodeCard, defaultSocial, encodeCard, FRIEND_ID_RE, LIMITS, type CardSource } from '../social/card';
import { cosmetic, cosmeticKey, isUnlocked, sanitizeEquipped, type CosmeticCtx } from '../social/cosmetics';
import { computeBadges } from '../social/badges';
import { TIERS } from '../ranking/tiers';

export interface Measurement {
  id: string;
  date: string;
  brust?: number;
  arm?: number;
  taille?: number;
  huefte?: number;
  oberschenkel?: number;
  wade?: number;
}

export interface NutriState {
  profile: NutritionProfile | null;
  log: LogEntry[];
  custom: Food[];
  favorites: string[];
  water: Record<string, number>;
  plan: { weekStart: string; locked: Record<string, string>; checked: string[] } | null;
  /** Gespeicherte Mahlzeiten („Mein Frühstück“) – mit einem Tipp komplett eintragen */
  meals: SavedMeal[];
}

export interface SavedMeal {
  id: string;
  name: string;
  items: Pick<LogEntry, 'foodId' | 'g' | 'food' | 'quick'>[];
  createdAt: number;
}

const defaultNutri = (): NutriState => ({ profile: null, log: [], custom: [], favorites: [], water: {}, plan: null, meals: [] });

export interface Wallet extends StreakState {
  id: 'wallet';
  coins: number;
  owned: string[];
  theme: string;
  logo: string;
  widgets: string[];
  history: { at: number; amount: number; reason: string }[];
  /** lokales Datum des letzten mit Coins belohnten Trainings */
  lastTrainingCoinDate?: string | null;
  /** höchste bereits belohnte Rangstufe (Index) je Übung – verhindert Farmen durch Löschen und Wiederholen */
  rewardedTier?: Record<string, number>;
  /** zuletzt gefeierte Flammenstufe je Serie (für die Evolutions-Animation) */
  flameSeen?: Partial<Record<'login' | 'weeks' | 'steps', number>>;
  /** Tage (lokal), an denen ein Fortschrittsfoto schon Coins gebracht hat – pro Datum, nicht pro Foto */
  photoCoinDates?: string[];
  /** bereits ausgezahlte Foto-Meilensteine (Anzahl Foto-Tage) */
  photoMilestones?: number[];
  /** schon eingelöste Einmal-Geschenke (IDs) – jedes gibt es nur einmal pro Gerät */
  gifts?: string[];
}

export function defaultWallet(): Wallet {
  return { id: 'wallet', coins: 0, streak: 0, bestStreak: 0, lastClaimDate: null, freezes: 0, owned: [DEFAULT_THEME, DEFAULT_LOGO], theme: DEFAULT_THEME, logo: DEFAULT_LOGO, widgets: [], history: [], photoCoinDates: [], photoMilestones: [] };
}

export const SEED_VERSION = 3;
/**
 * 2 (seit 2.7): Fortschrittsfotos (Metadaten, Einstellungen, optional Bilder).
 * 3 (seit 2.8): Profilkarte (profile.social) und Freunde. Ältere Backups bleiben importierbar.
 */
export const BACKUP_SCHEMA = 3;

export type StepSource = 'health' | 'live' | 'manual';
export interface StepDay {
  steps: number;
  source: StepSource;
  updatedAt: number;
}
export interface StepsState {
  id: 'steps';
  goal: number;
  days: Record<string, StepDay>;
  /** Apple Health / Health Connect verbunden (nur App-Store-Version) */
  healthLinked: boolean;
  lastSync: number | null;
  /** Tage, an denen das Ziel schon gefeiert (und belohnt) wurde */
  celebrated: string[];
}
export const defaultSteps = (): StepsState => ({ id: 'steps', goal: 10000, days: {}, healthLinked: false, lastSync: null, celebrated: [] });

export interface RestTimer {
  endsAt: number;
  duration: number;
}

export interface AppState {
  ready: boolean;
  error?: string;
  profile: Profile;
  equipment: Record<string, Equipment>;
  exercises: Exercise[];
  templates: Template[];
  workouts: Workout[];
  bodyweights: BodyweightEntry[];
  rest: RestTimer | null;
  wallet: Wallet;
  nutri: NutriState;
  measurements: Measurement[];
  steps: StepsState;
  /** Ablauf der App-Signatur in ms (nur iOS-App über AltStore), sonst null. Nicht gespeichert – kommt bei jedem Start frisch vom iPhone. */
  signatureExpires: number | null;
  /** Fortschrittsfotos – nur Metadaten; Bilder per getPhotoBlob */
  photos: ProgressPhoto[];
  photoSettings: PhotoSettings;
  /** Freunde: ausgetauschte Profilkarten (seit 2.8) */
  friends: FriendEntry[];
  version: number;
}

let state: AppState = {
  ready: false,
  profile: defaultProfile(),
  equipment: {},
  exercises: [],
  templates: [],
  workouts: [],
  bodyweights: [],
  rest: null,
  wallet: defaultWallet(),
  nutri: defaultNutri(),
  measurements: [],
  steps: defaultSteps(),
  signatureExpires: null,
  photos: [],
  photoSettings: defaultPhotoSettings(),
  friends: [],
  version: 0,
};

const listeners = new Set<() => void>();
function emit(next: Partial<AppState>) {
  state = { ...state, ...next, version: state.version + 1 };
  listeners.forEach((l) => l());
}
export function getState() {
  return state;
}
export function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}
export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, getState, getState);
}

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

const sortEx = (a: Exercise, b: Exercise) => a.order - b.order || a.name.localeCompare(b.name);
const sortW = (a: Workout, b: Workout) => b.startedAt - a.startedAt;
const sortPhotos = (a: ProgressPhoto, b: ProgressPhoto) => (a.date === b.date ? a.takenAt - b.takenAt : a.date < b.date ? -1 : 1);
const persistErr = (e: unknown) => {
  console.error(e);
  emit({ error: 'Speichern fehlgeschlagen: ' + (e instanceof Error ? e.message : String(e)) });
};

// ---------------------------------------------------------------- Laden & Seed
export async function initStore() {
  try {
    const [foodlog, customFoods, measurements, photoList, friends] = await Promise.all([
      db.getAll<LogEntry>('foodlog'),
      db.getAll<Food>('foods'),
      db.getAll<Measurement>('measurements'),
      db.getAll<ProgressPhoto>('photos'),
      db.getAll<FriendEntry>('friends'),
    ]);
    // Fotos, die länger als 30 Tage in „Zuletzt gelöscht“ liegen, endgültig entfernen (auch die Bilddaten)
    const expired = purgeable(photoList);
    for (const p of expired) {
      await db.remove('photos', p.id);
      await db.remove('photoblobs', p.id);
    }
    const photos = photoList.filter((p) => !expired.includes(p)).sort(sortPhotos);
    const [profiles, equipment, exercises, templates, workouts, bodyweights, meta] = await Promise.all([
      db.getAll<Profile>('profile'),
      db.getAll<Equipment>('equipment'),
      db.getAll<Exercise>('exercises'),
      db.getAll<Template>('templates'),
      db.getAll<Workout>('workouts'),
      db.getAll<BodyweightEntry>('bodyweights'),
      db.getAll<{ id: string; [k: string]: unknown }>('meta'),
    ]);
    let profile = profiles[0];
    const seedMeta = meta.find((m) => m.id === 'seed') as { id: string; version: number } | undefined;
    const restMeta = meta.find((m) => m.id === 'rest') as { id: string; timer: RestTimer | null } | undefined;
    const walletMeta = meta.find((m) => m.id === 'wallet') as Wallet | undefined;
    const stepsMeta = meta.find((m) => m.id === 'steps') as StepsState | undefined;
    const photoMeta = meta.find((m) => m.id === 'photoSettings') as (PhotoSettings & { id: string }) | undefined;
    const nutriMeta = meta.find((m) => m.id === 'nutri') as (Omit<NutriState, 'log' | 'custom'> & { id: string }) | undefined;
    const eqMap: Record<string, Equipment> = Object.fromEntries(equipment.map((e) => [e.id, e]));
    let exList = exercises;
    let tplList = templates;

    if (!profile) {
      profile = defaultProfile();
      await db.put('profile', profile);
    }
    // Profilkarte (seit 2.8): beim ersten Start anlegen, sonst mit Standardwerten auffüllen
    const social = normalizeSocial(profile);
    if (social !== profile.social) {
      profile = { ...profile, social };
      await db.put('profile', profile);
    }
    if (!seedMeta || seedMeta.version < SEED_VERSION) {
      // Fehlende Seed-Einträge ergänzen, Nutzer-Änderungen nie überschreiben
      const newEq = SEED_EQUIPMENT.filter((e) => !eqMap[e.id]);
      const newEx = SEED_EXERCISES.filter((e) => !exList.some((x) => x.id === e.id));
      const newTpl = SEED_TEMPLATES.filter((t) => !tplList.some((x) => x.id === t.id));
      await db.putMany('equipment', newEq);
      await db.putMany('exercises', newEx);
      await db.putMany('templates', newTpl);
      // v2: eigene 2000-Elo-Ziele für bestehende Übungen setzen (nur wenn noch keins gesetzt ist)
      if ((seedMeta?.version ?? 0) < 2) {
        const withCaps = exList.filter((e) => ELO_CAPS[e.id] != null && e.eloCapWeight === undefined).map((e) => ({ ...e, eloCapWeight: ELO_CAPS[e.id], updatedAt: Date.now() }));
        await db.putMany('exercises', withCaps);
        exList = exList.map((e) => withCaps.find((x) => x.id === e.id) ?? e);
      }
      await db.put('meta', { id: 'seed', version: SEED_VERSION });
      newEq.forEach((e) => (eqMap[e.id] = e));
      exList = [...exList, ...newEx];
      tplList = [...tplList, ...newTpl];
    }
    emit({
      ready: true,
      profile,
      equipment: eqMap,
      exercises: exList.sort(sortEx),
      templates: tplList,
      workouts: workouts.sort(sortW),
      bodyweights: bodyweights.sort((a, b) => a.date.localeCompare(b.date)),
      rest: restMeta?.timer && restMeta.timer.endsAt > Date.now() ? restMeta.timer : null,
      wallet: { ...defaultWallet(), ...(walletMeta ?? {}) },
      nutri: {
        ...defaultNutri(),
        ...(nutriMeta ? { profile: nutriMeta.profile, favorites: nutriMeta.favorites ?? [], water: nutriMeta.water ?? {}, plan: nutriMeta.plan ?? null, meals: nutriMeta.meals ?? [] } : {}),
        log: foodlog.sort((a, b) => a.createdAt - b.createdAt),
        custom: customFoods,
      },
      measurements: measurements.sort((a, b) => a.date.localeCompare(b.date)),
      steps: { ...defaultSteps(), ...(stepsMeta ?? {}) },
      photos,
      photoSettings: cleanPhotoSettings(photoMeta),
      friends: friends.sort((a, b) => b.updatedAt - a.updatedAt),
    });
    try {
      syncBadgeDates();
    } catch (e) {
      console.warn('Abzeichen konnten nicht berechnet werden', e);
    }
  } catch (e) {
    emit({ ready: true, error: 'Datenbank konnte nicht geöffnet werden: ' + (e instanceof Error ? e.message : String(e)) });
  }
}

// ---------------------------------------------------------------- Profil
export function updateProfile(patch: Partial<Profile>) {
  const profile = { ...state.profile, ...patch, updatedAt: Date.now() };
  emit({ profile });
  db.put('profile', profile).catch(persistErr);
}

// ---------------------------------------------------------------- Geräte & Übungen
export function updateEquipment(id: string, patch: Partial<Equipment>) {
  const eq = { ...state.equipment[id], ...patch, updatedAt: Date.now() };
  emit({ equipment: { ...state.equipment, [id]: eq } });
  db.put('equipment', eq).catch(persistErr);
}

export function upsertExercise(ex: Exercise) {
  const next = { ...ex, updatedAt: Date.now() };
  const list = state.exercises.some((e) => e.id === ex.id) ? state.exercises.map((e) => (e.id === ex.id ? next : e)) : [...state.exercises, next];
  emit({ exercises: list.sort(sortEx) });
  db.put('exercises', next).catch(persistErr);
}

export function updateExercise(id: string, patch: Partial<Exercise>) {
  const ex = state.exercises.find((e) => e.id === id);
  if (ex) upsertExercise({ ...ex, ...patch });
}

export function newExercise(partial: Partial<Exercise> & Pick<Exercise, 'name'>): Exercise {
  const now = Date.now();
  return {
    id: uid(),
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    category: 'stackMachine',
    loadType: 'stack',
    muscles: {},
    baseConfidence: 'mittel',
    calibrationFactor: 1,
    unilateral: false,
    inputHint: 'Zahl am Gewichtsblock.',
    step: 2.5,
    section: 'mein-gym',
    order: 50 + state.exercises.filter((e) => e.custom).length,
    custom: true,
    ...partial,
  };
}

// ---------------------------------------------------------------- Workouts
export function activeWorkout(s: AppState = state): Workout | undefined {
  return s.workouts.find((w) => !w.endedAt && !w.deletedAt);
}

export function newSet(type: WorkoutSet['type'] = 'work'): WorkoutSet {
  return { id: uid(), type, weight: null, reps: null, done: false };
}

function saveWorkout(w: Workout) {
  const list = state.workouts.some((x) => x.id === w.id) ? state.workouts.map((x) => (x.id === w.id ? w : x)) : [w, ...state.workouts];
  emit({ workouts: list.sort(sortW) });
  db.put('workouts', w).catch(persistErr);
}

export function startWorkout(templateId?: string): Workout {
  const existing = activeWorkout();
  if (existing) return existing;
  const tpl = state.templates.find((t) => t.id === templateId);
  const now = Date.now();
  const exercises: WorkoutExercise[] = (tpl?.items ?? [])
    .filter((it) => state.exercises.some((e) => e.id === it.exerciseId && !e.deletedAt && !e.archived))
    .map((it) => ({
      id: uid(),
      exerciseId: it.exerciseId,
      sets: [...Array.from({ length: it.warmups }, () => newSet('warmup')), ...Array.from({ length: it.sets }, () => newSet('work'))],
    }));
  const w: Workout = { id: uid(), createdAt: now, updatedAt: now, deletedAt: null, name: tpl?.name ?? 'Freies Training', templateId: tpl?.id, startedAt: now, endedAt: null, exercises };
  saveWorkout(w);
  if (tpl) saveTemplate({ ...tpl, lastUsedAt: now }, false);
  return w;
}

export function updateWorkout(id: string, mutate: (w: Workout) => void) {
  const w = state.workouts.find((x) => x.id === id);
  if (!w) return;
  const draft: Workout = structuredClone(w);
  mutate(draft);
  draft.updatedAt = Date.now();
  saveWorkout(draft);
}

/** Beendet das Training. Leere, nicht abgehakte Sätze und Übungen ohne Sätze werden entfernt. */
export function finishWorkout(id: string): Workout | null {
  const w = state.workouts.find((x) => x.id === id);
  if (!w) return null;
  const draft: Workout = structuredClone(w);
  draft.exercises = draft.exercises.map((we) => ({ ...we, sets: we.sets.filter((s) => s.done) })).filter((we) => we.sets.length > 0);
  if (!draft.exercises.length) {
    discardWorkout(id);
    return null;
  }
  draft.endedAt = Date.now();
  draft.updatedAt = draft.endedAt;
  saveWorkout(draft);
  setRest(null);
  try {
    syncBadgeDates();
  } catch (e) {
    console.warn('Abzeichen konnten nicht berechnet werden', e);
  }
  return draft;
}

export function discardWorkout(id: string) {
  emit({ workouts: state.workouts.filter((w) => w.id !== id) });
  db.remove('workouts', id).catch(persistErr);
  setRest(null);
}

export function deleteWorkout(id: string) {
  const w = state.workouts.find((x) => x.id === id);
  if (!w) return;
  saveWorkout({ ...w, deletedAt: Date.now(), updatedAt: Date.now() });
}

export function restoreWorkout(id: string) {
  const w = state.workouts.find((x) => x.id === id);
  if (!w) return;
  saveWorkout({ ...w, deletedAt: null, updatedAt: Date.now() });
}

/** Letzte abgeschlossene Sätze einer Übung (für „Letztes Mal“). */
export function lastSetsFor(exerciseId: string, excludeWorkoutId?: string): WorkoutSet[] {
  for (const w of state.workouts) {
    if (w.deletedAt || !w.endedAt || w.id === excludeWorkoutId) continue;
    const we = w.exercises.find((e) => e.exerciseId === exerciseId);
    if (we && we.sets.length) return we.sets;
  }
  return [];
}

/** Sätze der letzten `n` abgeschlossenen Einheiten einer Übung, neueste zuerst. */
export function historyFor(exerciseId: string, excludeWorkoutId?: string, n = 3): WorkoutSet[][] {
  const out: WorkoutSet[][] = [];
  for (const w of state.workouts) {
    if (out.length >= n) break;
    if (w.deletedAt || !w.endedAt || w.id === excludeWorkoutId) continue;
    const we = w.exercises.find((e) => e.exerciseId === exerciseId);
    if (we && we.sets.some((x) => x.done)) out.push(we.sets);
  }
  return out;
}

// ---------------------------------------------------------------- Trainingspläne
/** Standard-Aufwärmsätze: Mehrgelenk-Geräte bekommen einen, Isolationsübungen keinen. */
export function defaultWarmups(exerciseId: string): number {
  const ex = state.exercises.find((e) => e.id === exerciseId);
  if (!ex) return 0;
  if (ex.category === 'smith' || ex.category === 'barbell') return 1;
  return ['ex-chest-press', 'ex-row', 'ex-lat', 'ex-pullup', 'ex-dips', 'ex-legpress', 'ex-shoulder-press'].includes(ex.id) ? 1 : 0;
}

export function visibleTemplates(s: AppState = state): Template[] {
  return s.templates
    .filter((t) => !t.deletedAt)
    .sort((a, b) => (b.lastUsedAt ?? 0) - (a.lastUsedAt ?? 0) || b.updatedAt - a.updatedAt);
}

export function newTemplate(name = ''): Template {
  const now = Date.now();
  return { id: uid(), createdAt: now, updatedAt: now, deletedAt: null, name, items: [], lastUsedAt: null };
}

export function saveTemplate(t: Template, touch = true) {
  const next = touch ? { ...t, updatedAt: Date.now() } : t;
  const list = state.templates.some((x) => x.id === t.id) ? state.templates.map((x) => (x.id === t.id ? next : x)) : [...state.templates, next];
  emit({ templates: list });
  db.put('templates', next).catch(persistErr);
}

export function deleteTemplate(id: string) {
  const t = state.templates.find((x) => x.id === id);
  if (t) saveTemplate({ ...t, deletedAt: Date.now() });
}

export function restoreTemplate(id: string) {
  const t = state.templates.find((x) => x.id === id);
  if (t) saveTemplate({ ...t, deletedAt: null });
}

export function duplicateTemplate(id: string): Template | null {
  const t = state.templates.find((x) => x.id === id);
  if (!t) return null;
  const copy = { ...newTemplate(`${t.name} (Kopie)`.slice(0, 40)), items: t.items.map((i) => ({ ...i })) };
  saveTemplate(copy);
  return copy;
}

/** Plan aus einem abgeschlossenen Training: Reihenfolge, Anzahl Arbeits- und Aufwärmsätze werden übernommen. */
export function templateFromWorkout(workoutId: string, name: string): Template | null {
  const w = state.workouts.find((x) => x.id === workoutId);
  if (!w) return null;
  const t = newTemplate(name.slice(0, 40));
  t.items = w.exercises.map((we) => ({
    exerciseId: we.exerciseId,
    sets: Math.max(1, we.sets.filter((s) => s.type !== 'warmup').length),
    warmups: we.sets.filter((s) => s.type === 'warmup').length,
  }));
  saveTemplate(t);
  updateWorkout(w.id, (d) => (d.templateId = t.id));
  return t;
}

// ---------------------------------------------------------------- Coins, Streak & Shop
function saveWallet(w: Wallet) {
  emit({ wallet: w });
  db.put('meta', w).catch(persistErr);
}

/** Tagesbelohnung abholen. Gibt null zurück, wenn heute schon abgeholt wurde oder die Uhr zurückgestellt ist. */
export function claimDaily(today: string): { reward: Reward; freezesUsed: number; broken: boolean } | null {
  const w = state.wallet;
  const r = applyClaim(w, today);
  if (!r) return null;
  const history = [{ at: Date.now(), amount: r.reward.amount, reason: r.reward.kind === 'daily' ? `Tag ${r.reward.day}` : r.reward.label }, ...w.history].slice(0, 60);
  saveWallet({ ...w, ...r.state, coins: w.coins + r.reward.amount, history });
  return { reward: r.reward, freezesUsed: r.freezesUsed, broken: r.broken };
}

/** Einmal-Geschenk gutschreiben. Gibt die Menge zurück oder 0, wenn es schon eingelöst wurde. */
export function claimGift(id: string, amount: number, reason: string): number {
  const w = state.wallet;
  if (w.gifts?.includes(id)) return 0;
  const history = [{ at: Date.now(), amount, reason }, ...w.history].slice(0, 60);
  saveWallet({ ...w, coins: w.coins + amount, history, gifts: [...(w.gifts ?? []), id] });
  return amount;
}

export type BuyResult = { ok: true } | { ok: false; reason: string };
export function buyItem(id: string): BuyResult {
  const it = item(id);
  const w = state.wallet;
  if (!it) return { ok: false, reason: 'Diesen Artikel gibt es nicht.' };
  if (it.id === 'schutz') {
    if (w.freezes >= MAX_FREEZES) return { ok: false, reason: `Du hast schon ${MAX_FREEZES} Streak-Schutz auf Vorrat.` };
  } else if (w.owned.includes(id)) return { ok: false, reason: 'Gehört dir schon.' };
  if (w.coins < it.price) return { ok: false, reason: `Dir fehlen noch ${it.price - w.coins} Coins.` };
  const history = [{ at: Date.now(), amount: -it.price, reason: it.name }, ...w.history].slice(0, 60);
  const next: Wallet = { ...w, coins: w.coins - it.price, history };
  if (it.id === 'schutz') next.freezes = w.freezes + 1;
  else {
    next.owned = [...w.owned, id];
    if (it.kind === 'theme') next.theme = id;
    if (it.kind === 'logo') next.logo = id;
    if (it.kind === 'widget') next.widgets = [...w.widgets, id];
  }
  saveWallet(next);
  return { ok: true };
}

export function activateItem(id: string) {
  const it = item(id);
  const w = state.wallet;
  if (!it || !w.owned.includes(id)) return;
  if (it.kind === 'theme') saveWallet({ ...w, theme: id });
  if (it.kind === 'logo') saveWallet({ ...w, logo: id });
  if (it.kind === 'widget') saveWallet({ ...w, widgets: w.widgets.includes(id) ? w.widgets.filter((x) => x !== id) : [...w.widgets, id] });
}

// ---------------------------------------------------------------- Ernährung
function saveNutriMeta(n: NutriState) {
  db.put('meta', { id: 'nutri', profile: n.profile, favorites: n.favorites, water: n.water, plan: n.plan, meals: n.meals }).catch(persistErr);
}

export function setNutritionProfile(p: NutritionProfile) {
  const nutri = { ...state.nutri, profile: p };
  emit({ nutri });
  saveNutriMeta(nutri);
}

export function logFood(date: string, slot: MealSlot, food: Food, g: number): LogEntry {
  const e: LogEntry = { id: uid(), date, slot, foodId: food.id, g: Math.round(g * 10) / 10, createdAt: Date.now(), ...(food.custom || food.barcode ? { food } : {}) };
  emit({ nutri: { ...state.nutri, log: [...state.nutri.log, e] } });
  db.put('foodlog', e).catch(persistErr);
  return e;
}

export function logQuick(date: string, slot: MealSlot, q: NonNullable<LogEntry['quick']>): LogEntry {
  const e: LogEntry = { id: uid(), date, slot, foodId: 'quick', g: 0, createdAt: Date.now(), quick: q };
  emit({ nutri: { ...state.nutri, log: [...state.nutri.log, e] } });
  db.put('foodlog', e).catch(persistErr);
  return e;
}

export function updateLogEntry(id: string, patch: Partial<LogEntry>) {
  const log = state.nutri.log.map((e) => (e.id === id ? { ...e, ...patch } : e));
  emit({ nutri: { ...state.nutri, log } });
  const e = log.find((x) => x.id === id);
  if (e) db.put('foodlog', e).catch(persistErr);
}

export function deleteLogEntry(id: string): LogEntry | undefined {
  const e = state.nutri.log.find((x) => x.id === id);
  emit({ nutri: { ...state.nutri, log: state.nutri.log.filter((x) => x.id !== id) } });
  db.remove('foodlog', id).catch(persistErr);
  return e;
}

export function restoreLogEntry(e: LogEntry) {
  emit({ nutri: { ...state.nutri, log: [...state.nutri.log, e].sort((a, b) => a.createdAt - b.createdAt) } });
  db.put('foodlog', e).catch(persistErr);
}

/** Alle Einträge eines Tages (oder einer Mahlzeit) auf ein anderes Datum kopieren. */
export function copyEntries(fromDate: string, toDate: string, slot?: MealSlot): number {
  const src = state.nutri.log.filter((e) => e.date === fromDate && (!slot || e.slot === slot));
  const now = Date.now();
  const copies = src.map((e, i) => ({ ...e, id: uid(), date: toDate, createdAt: now + i }));
  emit({ nutri: { ...state.nutri, log: [...state.nutri.log, ...copies] } });
  db.putMany('foodlog', copies).catch(persistErr);
  return copies.length;
}

/** Einträge einer Mahlzeit als „Gespeicherte Mahlzeit“ ablegen. */
export function saveMeal(name: string, entries: LogEntry[]): SavedMeal | null {
  const items = entries.map((e) => ({ foodId: e.foodId, g: e.g, ...(e.food ? { food: e.food } : {}), ...(e.quick ? { quick: e.quick } : {}) }));
  if (!items.length || !name.trim()) return null;
  const meal: SavedMeal = { id: uid(), name: name.trim().slice(0, 40), items, createdAt: Date.now() };
  const nutri = { ...state.nutri, meals: [meal, ...(state.nutri.meals ?? [])] };
  emit({ nutri });
  saveNutriMeta(nutri);
  return meal;
}

export function deleteMeal(id: string) {
  const nutri = { ...state.nutri, meals: (state.nutri.meals ?? []).filter((m) => m.id !== id) };
  emit({ nutri });
  saveNutriMeta(nutri);
}

/** Gespeicherte Mahlzeit in eine Mahlzeit des Tages eintragen. Gibt die Anzahl der Einträge zurück. */
export function logMeal(date: string, slot: MealSlot, mealId: string): number {
  const meal = (state.nutri.meals ?? []).find((m) => m.id === mealId);
  if (!meal) return 0;
  const now = Date.now();
  const entries: LogEntry[] = meal.items.map((it, i) => ({ id: uid(), date, slot, foodId: it.foodId, g: it.g, createdAt: now + i, ...(it.food ? { food: it.food } : {}), ...(it.quick ? { quick: it.quick } : {}) }));
  emit({ nutri: { ...state.nutri, log: [...state.nutri.log, ...entries] } });
  db.putMany('foodlog', entries).catch(persistErr);
  return entries.length;
}

export function saveCustomFood(f: Food) {
  const custom = state.nutri.custom.some((x) => x.id === f.id) ? state.nutri.custom.map((x) => (x.id === f.id ? f : x)) : [...state.nutri.custom, f];
  emit({ nutri: { ...state.nutri, custom } });
  db.put('foods', f).catch(persistErr);
}

export function toggleFavorite(foodId: string) {
  const fav = state.nutri.favorites.includes(foodId) ? state.nutri.favorites.filter((x) => x !== foodId) : [...state.nutri.favorites, foodId];
  const nutri = { ...state.nutri, favorites: fav };
  emit({ nutri });
  saveNutriMeta(nutri);
}

export function addWater(date: string, ml: number) {
  const water = { ...state.nutri.water, [date]: Math.max(0, (state.nutri.water[date] ?? 0) + ml) };
  const nutri = { ...state.nutri, water };
  emit({ nutri });
  saveNutriMeta(nutri);
}

export function setPlanState(plan: NutriState['plan']) {
  const nutri = { ...state.nutri, plan };
  emit({ nutri });
  saveNutriMeta(nutri);
}

export function saveMeasurement(m: Measurement) {
  // Eine Messung pro Datum; beim erneuten Speichern wird sie vollständig ersetzt (geleerte Felder verschwinden)
  const list = state.measurements.some((x) => x.date === m.date) ? state.measurements.map((x) => (x.date === m.date ? { ...m, id: x.id } : x)) : [...state.measurements, m];
  emit({ measurements: list.sort((a, b) => a.date.localeCompare(b.date)) });
  const saved = list.find((x) => x.date === m.date)!;
  db.put('measurements', saved).catch(persistErr);
}

export function deleteMeasurement(id: string) {
  emit({ measurements: state.measurements.filter((x) => x.id !== id) });
  db.remove('measurements', id).catch(persistErr);
}

/**
 * Coins fürs Training: +5 pro Trainingstag (lokales Datum), +15 pro Rang-Aufstieg einer Übung –
 * jede Stufe je Übung nur einmal im Leben, damit Löschen und Wiederholen nichts bringt.
 */
export function awardTrainingCoins(today: string, ups: { exerciseId: string; tierIndex: number; beforeIndex: number }[]): number {
  const w = state.wallet;
  const lastDay = w.lastTrainingCoinDate ?? w.history.filter((h) => h.reason === 'Training').map((h) => todayStr(new Date(h.at))).sort().pop() ?? null;
  const trainedToday = lastDay === today;
  const rewardedTier = { ...(w.rewardedTier ?? {}) };
  let steps = 0;
  for (const u of ups) {
    const prev = Math.max(rewardedTier[u.exerciseId] ?? u.beforeIndex, u.beforeIndex);
    if (u.tierIndex > prev) {
      steps += 1;
      rewardedTier[u.exerciseId] = u.tierIndex;
    }
  }
  const amount = (trainedToday ? 0 : 5) + 15 * steps;
  if (!amount) return 0;
  const history = [
    ...(steps ? [{ at: Date.now(), amount: 15 * steps, reason: `Rang-Aufstieg${steps > 1 ? ` ×${steps}` : ''}` }] : []),
    ...(trainedToday ? [] : [{ at: Date.now(), amount: 5, reason: 'Training' }]),
    ...w.history,
  ].slice(0, 60);
  saveWallet({ ...w, coins: w.coins + amount, history, lastTrainingCoinDate: today, rewardedTier });
  return amount;
}

// ---------------------------------------------------------------- Schritte
function saveSteps(st: StepsState) {
  emit({ steps: st });
  db.put('meta', st).catch(persistErr);
}

export function setStepGoal(goal: number) {
  saveSteps({ ...state.steps, goal: Math.round(Math.min(50000, Math.max(1000, goal)) / 500) * 500 });
}

/**
 * Schritte eines Tages setzen bzw. ergänzen.
 *  - health: Wert aus Apple Health/Health Connect ist die Wahrheit (überschreibt, außer manuelle Angabe ist höher)
 *  - manual: überschreibt
 *  - live:   addiert die neu gezählten Schritte
 */
export function recordSteps(date: string, value: number, source: StepSource) {
  const cur = state.steps.days[date];
  const v = Math.max(0, Math.round(value));
  let next: StepDay;
  if (source === 'live') next = { steps: (cur?.steps ?? 0) + v, source: cur?.source === 'health' ? 'health' : 'live', updatedAt: Date.now() };
  else if (source === 'health') next = cur?.source === 'manual' && cur.steps > v ? cur : { steps: v, source, updatedAt: Date.now() };
  else next = { steps: v, source, updatedAt: Date.now() };
  if (cur && cur.steps === next.steps && cur.source === next.source) return;
  saveSteps({ ...state.steps, days: { ...state.steps.days, [date]: next } });
}

export function setHealthLinked(linked: boolean, lastSync: number | null = state.steps.lastSync) {
  saveSteps({ ...state.steps, healthLinked: linked, lastSync });
}

/**
 * Schrittziel eines Tages feiern: true beim ersten Mal. +3 Coins, wenn die Schritte gemessen (nicht eingetippt) sind.
 */
export function celebrateSteps(date: string): { first: boolean; coins: number } {
  if (state.steps.celebrated.includes(date)) return { first: false, coins: 0 };
  const day = state.steps.days[date];
  saveSteps({ ...state.steps, celebrated: [...state.steps.celebrated.slice(-120), date] });
  if (!day || day.source === 'manual') return { first: true, coins: 0 };
  const w = state.wallet;
  saveWallet({ ...w, coins: w.coins + 3, history: [{ at: Date.now(), amount: 3, reason: 'Schrittziel' }, ...w.history].slice(0, 60) });
  return { first: true, coins: 3 };
}

export function markFlameSeen(kind: 'login' | 'weeks' | 'steps', stage: number) {
  const w = state.wallet;
  if ((w.flameSeen?.[kind] ?? -1) === stage) return;
  saveWallet({ ...w, flameSeen: { ...(w.flameSeen ?? {}), [kind]: stage } });
}

// ---------------------------------------------------------------- App-Signatur (AltStore)
export function setSignatureExpires(ms: number | null) {
  if (state.signatureExpires !== ms) emit({ signatureExpires: ms });
}

// ---------------------------------------------------------------- Fortschrittsfotos („Mein Weg“)
function cleanPhotoSettings(m: Partial<PhotoSettings> & { id?: string } | undefined | null): PhotoSettings {
  const out: PhotoSettings & { id?: string } = { ...defaultPhotoSettings(), ...(m ?? {}) };
  delete out.id;
  return out;
}

function savePhotoSettings(ps: PhotoSettings) {
  emit({ photoSettings: ps });
  db.put('meta', { id: 'photoSettings', ...ps }).catch(persistErr);
}

export function updatePhotoSettings(patch: Partial<PhotoSettings>) {
  savePhotoSettings({ ...state.photoSettings, ...patch });
}

/** Gibt es heute schon ein (nicht gelöschtes) Fortschrittsfoto? */
export function hasPhotoToday(s: AppState, today: string = localDate(new Date())): boolean {
  return s.photos.some((p) => !p.deletedAt && p.date === today);
}

/**
 * Neues Foto speichern. Coins: +5 für das erste Foto des heutigen Tages (pro Datum, nicht pro Foto),
 * dazu einmalige Meilenstein-Boni bei 7 / 30 / 100 Foto-Tagen. Import und alte Mediathek-Bilder bringen nichts.
 */
export async function addPhoto(input: NewPhotoInput): Promise<AddPhotoResult> {
  const now = Date.now();
  const today = localDate(new Date(now));
  const bw = bodyweightAt(state.bodyweights, state.profile.bodyweightKg, input.takenAt);
  const photo: ProgressPhoto = {
    id: uid(),
    date: input.date,
    takenAt: input.takenAt,
    pose: input.pose,
    width: input.width,
    height: input.height,
    ...(input.workoutId ? { workoutId: input.workoutId } : {}),
    ...(bw.known ? { bodyweightKg: bw.kg } : {}),
    ...(input.note ? { note: input.note.slice(0, 140) } : {}),
    favorite: false,
    ...(input.fromLibrary ? { fromLibrary: true } : {}),
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
  const blobs: PhotoBlobs = { id: photo.id, full: input.full, thumb: input.thumb };
  await db.put('photoblobs', blobs);
  await db.put('photos', photo);

  const prevDays = photoDays(state.photos).length;
  const photos = [...state.photos, photo].sort(sortPhotos);
  const newDays = photoDays(photos).length;
  emit({ photos });
  if (state.photoSettings.lastPose !== input.pose) savePhotoSettings({ ...state.photoSettings, lastPose: input.pose });

  const w = state.wallet;
  const coinDates = w.photoCoinDates ?? [];
  const coins = photoCoinsFor({ today, photoDate: input.date, fromLibrary: input.fromLibrary, coinDates });
  // Meilensteine nur mit echten neuen Foto-Tagen von heute – rückwirkend nachgetragene Bilder zählen nicht
  const milestone = coins > 0 ? milestoneReached(prevDays, newDays, w.photoMilestones ?? []) : null;
  if (coins > 0 || milestone) {
    const history = [
      ...(milestone ? [{ at: now, amount: milestone.coins, reason: `Foto-Meilenstein ${milestone.days} Tage` }] : []),
      ...(coins > 0 ? [{ at: now, amount: coins, reason: 'Fortschrittsfoto' }] : []),
      ...w.history,
    ].slice(0, 60);
    saveWallet({
      ...w,
      coins: w.coins + coins + (milestone?.coins ?? 0),
      history,
      photoCoinDates: coins > 0 ? [...coinDates, today].slice(-400) : coinDates,
      photoMilestones: milestone ? [...(w.photoMilestones ?? []), milestone.days] : (w.photoMilestones ?? []),
    });
  }
  return { photo, coins, milestone };
}

export function updatePhoto(id: string, patch: Partial<Pick<ProgressPhoto, 'note' | 'favorite' | 'pose' | 'date'>>) {
  const cur = state.photos.find((p) => p.id === id);
  if (!cur) return;
  const next: ProgressPhoto = { ...cur, ...patch, updatedAt: Date.now() };
  if (patch.note !== undefined) {
    const n = patch.note.trim().slice(0, 140);
    if (n) next.note = n;
    else delete next.note;
  }
  emit({ photos: state.photos.map((p) => (p.id === id ? next : p)).sort(sortPhotos) });
  db.put('photos', next).catch(persistErr);
}

/** In „Zuletzt gelöscht“ verschieben (30 Tage wiederherstellbar) */
export function deletePhoto(id: string) {
  const cur = state.photos.find((p) => p.id === id);
  if (!cur) return;
  const next = { ...cur, deletedAt: Date.now(), updatedAt: Date.now() };
  emit({ photos: state.photos.map((p) => (p.id === id ? next : p)) });
  db.put('photos', next).catch(persistErr);
}

export function restorePhoto(id: string) {
  const cur = state.photos.find((p) => p.id === id);
  if (!cur) return;
  const next = { ...cur, deletedAt: null, updatedAt: Date.now() };
  emit({ photos: state.photos.map((p) => (p.id === id ? next : p)) });
  db.put('photos', next).catch(persistErr);
}

/** Endgültig löschen (Metadaten und Bild) */
export async function purgePhoto(id: string) {
  emit({ photos: state.photos.filter((p) => p.id !== id) });
  try {
    await db.remove('photos', id);
    await db.remove('photoblobs', id);
  } catch (e) {
    persistErr(e);
  }
}

export async function getPhotoBlob(id: string, kind: 'full' | 'thumb'): Promise<Blob | null> {
  try {
    const b = await db.get<PhotoBlobs>('photoblobs', id);
    return (b?.[kind] ?? b?.full) ?? null;
  } catch {
    return null;
  }
}

async function blobBytes(b: Blob): Promise<Uint8Array> {
  return new Uint8Array(await b.arrayBuffer());
}

/** Foto-Sicherung als ZIP: photos.json (Metadaten) + JJJJ-MM-TT_pose_id.jpg. Gelöschte Fotos bleiben draußen. */
export async function exportPhotosZip(): Promise<Blob> {
  const list = state.photos.filter((p) => !p.deletedAt);
  const files: { name: string; data: Uint8Array; date?: Date }[] = [];
  const meta: (ProgressPhoto & { file: string })[] = [];
  for (const p of list) {
    const b = await getPhotoBlob(p.id, 'full');
    if (!b) continue;
    const file = photoFileName(p);
    files.push({ name: file, data: await blobBytes(b), date: new Date(p.takenAt) });
    meta.push({ ...p, file });
  }
  const json = JSON.stringify({ app: 'LiftRank', kind: 'photos', schema: 1, exportedAt: new Date().toISOString(), photos: meta }, null, 1);
  files.unshift({ name: 'photos.json', data: new TextEncoder().encode(json) });
  const zip = createZip(files);
  updatePhotoSettings({ lastPhotoBackupAt: Date.now() });
  return new Blob([zip as BlobPart], { type: 'application/zip' });
}

async function thumbFor(full: Blob): Promise<Blob> {
  if (typeof document === 'undefined') return full;
  try {
    const { makeThumb } = await import('../photos/process');
    return await makeThumb(full);
  } catch {
    return full;
  }
}

/** Foto-Sicherung (ZIP) einlesen. Vorhandene IDs werden übersprungen, Coins gibt es dafür keine. */
export async function importPhotosZip(file: Blob): Promise<{ added: number; skipped: number }> {
  const entries = readZip(new Uint8Array(await file.arrayBuffer()));
  const index = entries.find((e) => e.name === 'photos.json');
  if (!index) throw new Error('In der ZIP-Datei fehlt photos.json – ist das eine LiftRank-Foto-Sicherung?');
  let parsed: { app?: string; kind?: string; photos?: (ProgressPhoto & { file?: string })[] };
  try {
    parsed = JSON.parse(new TextDecoder().decode(index.data));
  } catch {
    throw new Error('photos.json ist beschädigt.');
  }
  if (parsed.app !== 'LiftRank' || parsed.kind !== 'photos' || !Array.isArray(parsed.photos)) throw new Error('Das ist keine LiftRank-Foto-Sicherung.');
  const byName = new Map(entries.map((e) => [e.name, e.data]));
  const have = new Set(state.photos.map((p) => p.id));
  let added = 0;
  let skipped = 0;
  const fresh: ProgressPhoto[] = [];
  for (const raw of parsed.photos) {
    const data = raw.file ? byName.get(raw.file) : undefined;
    if (!raw.id || have.has(raw.id) || !data) {
      skipped++;
      continue;
    }
    const { file: _file, ...meta } = raw;
    void _file;
    const photo: ProgressPhoto = { ...meta, favorite: !!meta.favorite, deletedAt: null };
    const full = new Blob([data as BlobPart], { type: 'image/jpeg' });
    await db.put('photoblobs', { id: photo.id, full, thumb: await thumbFor(full) });
    await db.put('photos', photo);
    fresh.push(photo);
    have.add(photo.id);
    added++;
  }
  if (fresh.length) emit({ photos: [...state.photos, ...fresh].sort(sortPhotos) });
  return { added, skipped };
}

// ---------------------------------------------------------------- Pausentimer
export function setRest(timer: RestTimer | null) {
  emit({ rest: timer });
  scheduleRestEnd(state.profile.restNotify === false ? null : (timer?.endsAt ?? null));
  db.put('meta', { id: 'rest', timer }).catch(() => undefined);
}

// ---------------------------------------------------------------- Körpergewicht
export function addBodyweight(date: string, kg: number) {
  const now = Date.now();
  const existing = state.bodyweights.find((b) => b.date === date && !b.deletedAt);
  const entry: BodyweightEntry = existing ? { ...existing, kg, updatedAt: now } : { id: uid(), createdAt: now, updatedAt: now, deletedAt: null, date, kg };
  const list = existing ? state.bodyweights.map((b) => (b.id === existing.id ? entry : b)) : [...state.bodyweights, entry];
  emit({ bodyweights: list.sort((a, b) => a.date.localeCompare(b.date)), profile: { ...state.profile, bodyweightKg: latestBodyweight(list) ?? kg } });
  db.put('bodyweights', entry).catch(persistErr);
  db.put('profile', state.profile).catch(persistErr);
}

export function deleteBodyweight(id: string) {
  const list = state.bodyweights.map((b) => (b.id === id ? { ...b, deletedAt: Date.now(), updatedAt: Date.now() } : b));
  emit({ bodyweights: list });
  const e = list.find((b) => b.id === id);
  if (e) db.put('bodyweights', e).catch(persistErr);
}

export function latestBodyweight(list: BodyweightEntry[] = state.bodyweights): number | undefined {
  const alive = list.filter((b) => !b.deletedAt);
  return alive.length ? alive[alive.length - 1].kg : undefined;
}

// ---------------------------------------------------------------- Profilkarte, Cosmetics & Freunde (seit 2.8)
const HEX = /^#[0-9a-fA-F]{6}$/;

/** Fehlende Felder auffüllen (gibt dasselbe Objekt zurück, wenn nichts fehlt) */
function normalizeSocial(profile: Profile): SocialProfile {
  const cur = profile.social;
  const base = defaultSocial(profile);
  if (!cur) return base;
  const next: SocialProfile = {
    ...base,
    ...cur,
    friendId: FRIEND_ID_RE.test(cur.friendId ?? '') ? cur.friendId : base.friendId,
    cardColors: Array.isArray(cur.cardColors) && cur.cardColors.length === 2 && cur.cardColors.every((c) => HEX.test(c)) ? cur.cardColors : base.cardColors,
    equipped: sanitizeEquipped(cur.equipped),
    share: { ...base.share, ...(cur.share ?? {}) },
    badges: Array.isArray(cur.badges) ? cur.badges.slice(0, 6) : [],
    badgeDates: cur.badgeDates ?? {},
    showcase: Array.isArray(cur.showcase) ? cur.showcase.slice(0, 3) : [],
  };
  const same = (Object.keys(next) as (keyof SocialProfile)[]).every((k) => JSON.stringify(next[k]) === JSON.stringify(cur[k]));
  return same ? cur : next;
}

/** Eigene Profilkarte; legt sie beim ersten Zugriff an (normalerweise schon in initStore geschehen). */
function social(s: AppState = state): SocialProfile {
  if (s.profile.social) return s.profile.social;
  const created = normalizeSocial(s.profile);
  if (s === state) updateProfile({ social: created });
  return created;
}

function cardSource(s: AppState = state): CardSource {
  return { profile: { ...s.profile, social: social(s) }, exercises: s.exercises, equipment: s.equipment, workouts: s.workouts, bodyweights: s.bodyweights, wallet: s.wallet };
}

export function updateSocial(patch: Partial<SocialProfile>) {
  const cur = social();
  const next: SocialProfile = { ...cur, ...patch };
  next.displayName = (next.displayName ?? '').slice(0, LIMITS.name);
  next.status = (next.status ?? '').slice(0, LIMITS.status);
  next.about = (next.about ?? '').slice(0, LIMITS.about);
  next.badges = (next.badges ?? []).slice(0, 6);
  next.showcase = (next.showcase ?? []).slice(0, LIMITS.showcase);
  if (!next.cardColors || next.cardColors.length !== 2 || !next.cardColors.every((c) => HEX.test(c))) next.cardColors = cur.cardColors;
  updateProfile({ social: next });
}

/** Freischalt-Kontext für Cosmetics. `currentOverallTierIndex`: aktueller Gesamtrang, falls die UI ihn schon kennt. */
export function cosmeticCtx(s: AppState = state, currentOverallTierIndex = -1): CosmeticCtx {
  const dates = s.profile.social?.badgeDates ?? {};
  let best = currentOverallTierIndex;
  for (const id of Object.keys(dates)) {
    if (!id.startsWith('tier:')) continue;
    best = Math.max(best, TIERS.findIndex((t) => t.id === id.slice(5)));
  }
  return {
    owned: s.wallet.owned,
    bestOverallTierIndex: best,
    streak: Math.max(s.wallet.bestStreak ?? 0, s.wallet.streak ?? 0),
    workouts: s.workouts.filter((w) => !w.deletedAt && w.endedAt).length,
  };
}

/** Ausrüsten – nur was freigeschaltet ist. */
export function equipCosmetic(kind: CosmeticKind, id: string): boolean {
  const def = cosmetic(id, kind);
  if (!def) return false;
  let ctx = cosmeticCtx();
  if (def.unlock?.type === 'overallTier') {
    const ov = computeOverview({ exercises: state.exercises, equipment: state.equipment, workouts: state.workouts, bodyweights: state.bodyweights, profile: state.profile, mode: state.profile.comparisonMode });
    ctx = cosmeticCtx(state, ov.overall?.tier.index ?? -1);
  }
  if (!isUnlocked(def, ctx)) return false;
  const cur = social();
  updateSocial({ equipped: { ...cur.equipped, [kind]: id } });
  return true;
}

/** Kaufen über den normalen Shop-Kauf (Shop-ID „kind:id“). Ausführlicher Grund bei Misserfolg: buyItem(cosmeticKey(def)). */
export function buyCosmetic(id: string): boolean {
  const def = cosmetic(id);
  if (!def || def.price == null || def.price <= 0) return false;
  return buyItem(cosmeticKey(def)).ok;
}

/**
 * Erst-Daten der Abzeichen festhalten (z. B. „Gesamtrang Platin seit …“). Läuft beim Start und nach jedem Training.
 * Der höchste Gesamtrang wird so dauerhaft gemerkt – Rang-Cosmetics bleiben freigeschaltet, auch wenn der aktuelle Rang sinkt.
 */
export function syncBadgeDates(now = Date.now()) {
  const sp = state.profile.social;
  if (!sp) return;
  const ov = computeOverview({ exercises: state.exercises, equipment: state.equipment, workouts: state.workouts, bodyweights: state.bodyweights, profile: state.profile, mode: state.profile.comparisonMode, asOf: now });
  const prevBest = cosmeticCtx(state).bestOverallTierIndex;
  const cur = ov.overall?.tier.index ?? -1;
  const bestOverall = cur > prevBest ? { tierIndex: cur, date: now } : prevBest >= 0 ? { tierIndex: prevBest, date: sp.badgeDates[`tier:${TIERS[prevBest].id}`] ?? now } : null;
  const earned = computeBadges({ workouts: state.workouts, bestStreak: Math.max(state.wallet.bestStreak ?? 0, state.wallet.streak ?? 0), bestOverall, knownDates: sp.badgeDates, now });
  const dates = { ...sp.badgeDates };
  let changed = false;
  for (const b of earned) {
    if (dates[b.id] == null) {
      dates[b.id] = b.date;
      changed = true;
    }
  }
  if (changed) updateSocial({ badgeDates: dates });
}

export function myFriendCard(now = Date.now()): FriendCard {
  return buildMyCard(cardSource(), { now });
}

/** Freundes-Code zum Teilen („LRF1:…“) – Bilder nur mit den Schaltern in social.share */
export async function myFriendCode(): Promise<string> {
  return encodeCard(await buildMyCardForShare(cardSource()));
}

/** Code einfügen → Freund anlegen oder aktualisieren. Wirft CardError bei ungültigem Code. */
export async function addFriendFromCode(text: string): Promise<{ status: 'added' | 'updated' | 'own'; entry?: FriendEntry }> {
  const card = await decodeCard(text);
  if (card.friendId === social().friendId) return { status: 'own' };
  const now = Date.now();
  const existing = state.friends.find((f) => f.id === card.friendId);
  const entry: FriendEntry = existing ? { ...existing, card, updatedAt: now } : { id: card.friendId, card, addedAt: now, updatedAt: now };
  emit({ friends: [entry, ...state.friends.filter((f) => f.id !== entry.id)] });
  await db.put('friends', entry).catch(persistErr);
  return { status: existing ? 'updated' : 'added', entry };
}

export function removeFriend(id: string) {
  emit({ friends: state.friends.filter((f) => f.id !== id) });
  db.remove('friends', id).catch(persistErr);
}

export function setFriendNickname(id: string, nick: string) {
  const f = state.friends.find((x) => x.id === id);
  if (!f) return;
  const nickname = nick.trim().slice(0, LIMITS.name);
  const entry: FriendEntry = { ...f, nickname: nickname || undefined };
  emit({ friends: state.friends.map((x) => (x.id === id ? entry : x)) });
  db.put('friends', entry).catch(persistErr);
}

export { CardError };

// ---------------------------------------------------------------- Backup
export interface Backup {
  app: 'LiftRank';
  schema: number;
  exportedAt: string;
  data: {
    profile: Profile;
    equipment: Equipment[];
    exercises: Exercise[];
    templates: Template[];
    workouts: Workout[];
    bodyweights: BodyweightEntry[];
    wallet?: Wallet;
    nutri?: NutriState;
    measurements?: Measurement[];
    steps?: StepsState;
    /** seit Schema 2: Foto-Metadaten (ohne Bilder) */
    photos?: ProgressPhoto[];
    photoSettings?: PhotoSettings;
    /** nur wenn „Fotos ins Backup aufnehmen“ an ist: Bilder als Base64 (JPEG) */
    photoBlobs?: { id: string; full: string; thumb?: string }[];
    /** seit Schema 3: Freunde (Profilkarten). Die eigene Karte steckt in profile.social. */
    friends?: FriendEntry[];
  };
}

export function buildBackup(): Backup {
  return {
    app: 'LiftRank',
    schema: BACKUP_SCHEMA,
    exportedAt: new Date().toISOString(),
    data: {
      // eigenes Banner-Bild nur mit „Fotos ins Backup aufnehmen“
      profile:
        state.profile.social?.customBanner && !state.photoSettings.includeInBackup
          ? { ...state.profile, social: { ...state.profile.social, customBanner: undefined } }
          : state.profile,
      equipment: Object.values(state.equipment),
      exercises: state.exercises,
      templates: state.templates,
      workouts: state.workouts,
      bodyweights: state.bodyweights,
      wallet: state.wallet,
      nutri: state.nutri,
      measurements: state.measurements,
      steps: state.steps,
      photos: state.photos.filter((p) => !p.deletedAt),
      photoSettings: state.photoSettings,
      friends: state.friends,
    },
  };
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * Backup für den Export: wie buildBackup, und wenn „Fotos ins Backup aufnehmen“ an ist, zusätzlich die Bilder.
 * (buildBackup bleibt synchron und klein – die Bilder sind groß und müssen asynchron gelesen werden.)
 */
export async function buildBackupWithPhotos(): Promise<Backup> {
  const b = buildBackup();
  if (!state.photoSettings.includeInBackup) return b;
  const photoBlobs: NonNullable<Backup['data']['photoBlobs']> = [];
  for (const p of b.data.photos ?? []) {
    const full = await getPhotoBlob(p.id, 'full');
    if (!full) continue;
    const thumb = await getPhotoBlob(p.id, 'thumb');
    photoBlobs.push({ id: p.id, full: bytesToBase64(await blobBytes(full)), ...(thumb && thumb !== full ? { thumb: bytesToBase64(await blobBytes(thumb)) } : {}) });
  }
  return { ...b, data: { ...b.data, photoBlobs } };
}

export function markBackupDone() {
  updateProfile({ lastBackupAt: Date.now() });
}

export function parseBackup(text: string): Backup {
  let obj: unknown;
  try {
    obj = JSON.parse(text);
  } catch {
    throw new Error('Die Datei ist kein gültiges JSON.');
  }
  const b = obj as Backup;
  if (!b || b.app !== 'LiftRank' || !b.data) throw new Error('Das ist kein LiftRank-Backup.');
  if (b.schema > BACKUP_SCHEMA) throw new Error('Das Backup stammt aus einer neueren App-Version.');
  for (const k of ['equipment', 'exercises', 'templates', 'workouts', 'bodyweights'] as const) {
    if (!Array.isArray(b.data[k])) throw new Error(`Backup unvollständig: ${k} fehlt.`);
  }
  return b;
}

export async function restoreBackup(b: Backup) {
  // Fotos auf dem Gerät nie durch ein Backup ohne Bilder verlieren: Foto-Stores bleiben stehen,
  // Bilder aus dem Backup werden ergänzt, Metadaten nur übernommen, wenn das Bild vorhanden ist.
  const keepSettings = state.photoSettings;
  // Freunde bleiben stehen, wenn das Backup (älter als 2.8) keine enthält
  await db.clearAll(b.data.friends ? ['photos', 'photoblobs'] : ['photos', 'photoblobs', 'friends']);
  const jpeg = (b64: string) => new Blob([base64ToBytes(b64) as BlobPart], { type: 'image/jpeg' });
  const blobById = new Map((b.data.photoBlobs ?? []).map((x) => [x.id, x]));
  for (const p of b.data.photos ?? []) {
    const inBackup = blobById.get(p.id);
    if (inBackup) {
      const full = jpeg(inBackup.full);
      await db.put('photoblobs', { id: p.id, full, thumb: inBackup.thumb ? jpeg(inBackup.thumb) : full });
      await db.put('photos', { ...p, deletedAt: null });
    } else if (await db.get<PhotoBlobs>('photoblobs', p.id)) {
      await db.put('photos', p);
    }
  }
  await db.put('meta', { id: 'photoSettings', ...cleanPhotoSettings(b.data.photoSettings ?? keepSettings) });
  // Profilkarte: ohne Banner-Bild im Backup das vorhandene behalten
  const restoredSocial = b.data.profile.social;
  const keepBanner = state.profile.social?.customBanner;
  await db.put('profile', {
    ...b.data.profile,
    id: 'profile',
    ...(restoredSocial ? { social: { ...restoredSocial, customBanner: restoredSocial.customBanner ?? keepBanner } } : state.profile.social ? { social: state.profile.social } : {}),
  });
  if (b.data.friends) await db.putMany('friends', b.data.friends.filter((f) => f && typeof f.id === 'string' && f.card));
  await db.putMany('equipment', b.data.equipment);
  await db.putMany('exercises', b.data.exercises);
  await db.putMany('templates', b.data.templates);
  await db.putMany('workouts', b.data.workouts);
  await db.putMany('bodyweights', b.data.bodyweights);
  if (b.data.wallet) await db.put('meta', { ...defaultWallet(), ...b.data.wallet, id: 'wallet' });
  if (b.data.nutri) {
    const n = b.data.nutri;
    await db.put('meta', { id: 'nutri', profile: n.profile, favorites: n.favorites ?? [], water: n.water ?? {}, plan: n.plan ?? null, meals: n.meals ?? [] });
    await db.putMany('foodlog', n.log ?? []);
    await db.putMany('foods', n.custom ?? []);
  }
  if (b.data.measurements) await db.putMany('measurements', b.data.measurements);
  if (b.data.steps) await db.put('meta', { ...defaultSteps(), ...b.data.steps, id: 'steps' });
  // Seed-Version 1 setzen, damit spätere Migrationen (z. B. 2000-Elo-Ziele) auch auf alte Backups angewendet werden
  await db.put('meta', { id: 'seed', version: 1 });
  await initStore();
}

export async function resetAll() {
  await db.clearAll();
  await initStore();
}

export function setsCsv(): string {
  const exName = Object.fromEntries(state.exercises.map((e) => [e.id, e.name]));
  const typeName = { warmup: 'Aufwärmen', work: 'Arbeitssatz', drop: 'Drop-Set', failure: 'Bis Versagen' } as const;
  const rows = [['Datum', 'Training', 'Übung', 'Satz', 'Typ', 'Gewicht (kg)', 'Wdh.', 'RIR', 'Einarmig'].join(';')];
  for (const w of [...state.workouts].reverse()) {
    if (w.deletedAt || !w.endedAt) continue;
    const date = new Date(w.startedAt).toISOString().slice(0, 16).replace('T', ' ');
    for (const we of w.exercises) {
      we.sets.forEach((s, i) => {
        rows.push(
          [date, w.name, exName[we.exerciseId] ?? we.exerciseId, i + 1, typeName[s.type], s.weight?.toString().replace('.', ',') ?? '', s.reps ?? '', s.rir ?? '', s.singleArm ? 'ja' : '']
            .map((v) => `"${String(v).replace(/"/g, '""')}"`)
            .join(';'),
        );
      });
    }
  }
  return '﻿' + rows.join('\n');
}
