/**
 * Profilkarte zum Austausch zwischen Freunden (Auftrag §1, §3.4).
 * Kein Server: Die Karte wird als Text-Code „LRF1:…“ (deflate-raw + base64url) über das Teilen-Menü verschickt.
 *
 * Datenschutz: Standard-Karte OHNE Profilbild, eigenes Banner, Körpergewicht und Alter – die kommen nur mit Schalter dazu.
 * Nie enthalten: Fortschrittsfotos, Ernährung, Schritte, Geburtsdatum, Notizen, Geräte-Details.
 */
import { MUSCLE_GROUPS, type BodyweightEntry, type Equipment, type Exercise, type MuscleGroup, type Profile, type Workout } from '../data/types';
import { ageAt, bodyweightAt, computeOverview, type Overview, type RankContext } from '../ranking/engine';
import { tierFor } from '../ranking/tiers';
import { computeBadges, totalTonnes } from './badges';
import { cosmetic, DEFAULT_EQUIPPED } from './cosmetics';
import type { CardExercise, DualElo, EquippedCosmetics, FriendCard, SocialProfile } from './types';

export const APP_VERSION = '2.8.0';
const DAY = 86_400_000;
const WEEK = 7 * DAY;
export const HISTORY_WEEKS = 26;
/** Zielgröße des Codes ohne Bilder (Auftrag §3.4) */
export const MAX_CODE_NO_IMAGES = 6 * 1024;
/** Obergrenze beim Einfügen */
export const MAX_CODE_LENGTH = 120 * 1024;
/** max. Länge einer Bild-Data-URL (≈ 60 KB Bilddaten) */
export const MAX_IMAGE_URL = 82 * 1024;
export const LIMITS = { name: 24, status: 60, about: 190, exercises: 60, history: 30, badges: 12, showcase: 3, exName: 60, key: 80 } as const;

// ---------------------------------------------------------------- Fehler
export class CardError extends Error {
  constructor(message = 'Der Code ist unvollständig oder beschädigt.') {
    super(message);
    this.name = 'CardError';
  }
}

// ---------------------------------------------------------------- Freundes-ID
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const FRIEND_ID_RE = /^LR-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/;

export function newFriendId(): string {
  const bytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < 8; i++) bytes[i] = Math.floor(Math.random() * 256);
  const c = [...bytes].map((b) => CROCKFORD[b % 32]).join('');
  return `LR-${c.slice(0, 4)}-${c.slice(4)}`;
}

export function defaultSocial(profile: Pick<Profile, 'name' | 'createdAt'>, now = Date.now()): SocialProfile {
  return {
    friendId: newFriendId(),
    displayName: (profile.name?.trim() || 'Athlet').slice(0, LIMITS.name),
    status: '',
    about: '',
    cardColors: ['#C9A35A', '#2B1631'],
    equipped: { ...DEFAULT_EQUIPPED },
    badges: [],
    badgeDates: {},
    showcase: [],
    share: { avatar: false, banner: false, bodyweight: false, age: false },
    createdAt: profile.createdAt || now,
  };
}

// ---------------------------------------------------------------- Karte bauen
/** Was buildMyCard aus dem App-Zustand braucht (bewusst schmal, damit die Datei ohne Store testbar bleibt) */
export interface CardSource {
  profile: Profile;
  exercises: Exercise[];
  equipment: Record<string, Equipment>;
  workouts: Workout[];
  bodyweights: BodyweightEntry[];
  wallet: { streak: number; bestStreak: number };
}

const r1 = (v: number) => Math.round(v * 10) / 10;

function ctxFor(src: CardSource, mode: 'age' | 'all', asOf?: number): RankContext {
  return { exercises: src.exercises, equipment: src.equipment, workouts: src.workouts, bodyweights: src.bodyweights, profile: src.profile, mode, asOf };
}

const dual = (a: number | null | undefined, b: number | null | undefined): DualElo => ({ age: a ?? null, all: b ?? null });

/** Wochenpunkte (Ende jeder Woche, max. 26) ab dem ersten Training */
export function weekPoints(workouts: Workout[], now: number, weeks = HISTORY_WEEKS): number[] {
  const done = workouts.filter((w) => !w.deletedAt && w.endedAt);
  if (!done.length) return [];
  const first = Math.min(...done.map((w) => w.startedAt));
  const out: number[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const t = now - i * WEEK;
    if (t >= first) out.push(t);
  }
  return out;
}

export interface BuildOptions {
  now?: number;
  appVersion?: string;
  /** schon fertig verkleinerte Bilder (siehe buildMyCardForShare) */
  avatar?: string;
  customBanner?: string;
}

/** Eigene Karte – synchron, ohne Bilder-Verkleinerung (Bilder nur über opts bzw. buildMyCardForShare). */
export function buildMyCard(src: CardSource, opts: BuildOptions = {}): FriendCard {
  const now = opts.now ?? Date.now();
  const social = src.profile.social ?? defaultSocial(src.profile, now);
  const ovAge = computeOverview(ctxFor(src, 'age', now));
  const ovAll = computeOverview(ctxFor(src, 'all', now));

  // Wochen-Verlauf: je Woche zwei Übersichten (beide Vergleichsgruppen)
  const points = weekPoints(src.workouts, now);
  const snaps: { t: number; age: Overview; all: Overview }[] = points.map((t) => ({ t, age: computeOverview(ctxFor(src, 'age', t)), all: computeOverview(ctxFor(src, 'all', t)) }));
  const history: FriendCard['history'] = snaps
    .map((p) => {
      const muscles: Record<string, DualElo> = {};
      for (const g of MUSCLE_GROUPS) {
        const a = p.age.groups[g.id]?.elo;
        const b = p.all.groups[g.id]?.elo;
        if (a != null || b != null) muscles[g.id] = dual(a, b);
      }
      return { t: p.t, overall: dual(p.age.overall?.elo, p.all.overall?.elo), muscles };
    })
    .filter((h) => h.overall.age != null || h.overall.all != null || Object.keys(h.muscles).length > 0);

  const exercises: CardExercise[] = [];
  for (const ex of src.exercises) {
    const ra = ovAge.exercises[ex.id];
    const rb = ovAll.exercises[ex.id];
    const r = rb ?? ra;
    if (!r) continue;
    const exHistory = snaps
      .map((p) => ({ t: p.t, age: p.age.exercises[ex.id]?.elo ?? null, all: p.all.exercises[ex.id]?.elo ?? null }))
      .filter((h) => h.age != null || h.all != null);
    exercises.push({
      id: ex.id,
      name: ex.name.slice(0, LIMITS.exName),
      ...(ex.standardsKey ? { standardsKey: ex.standardsKey.slice(0, LIMITS.key) } : {}),
      weight: r1(r.best.weight),
      reps: r.best.reps,
      e1rm: r1(r.best.e1rm),
      elo: dual(ra?.elo, rb?.elo),
      date: r.best.date,
      ...(exHistory.length ? { history: exHistory } : {}),
    });
    if (exercises.length >= LIMITS.exercises) break;
  }

  const muscles: Record<string, DualElo> = {};
  for (const g of MUSCLE_GROUPS) {
    const a = ovAge.groups[g.id]?.elo;
    const b = ovAll.groups[g.id]?.elo;
    if (a != null || b != null) muscles[g.id] = dual(a, b);
  }

  // höchster Gesamtrang (im eigenen Vergleichsmodus) für das Rang-Abzeichen
  const mode = src.profile.comparisonMode;
  let bestOverall: { tierIndex: number; date: number } | null = null;
  const consider = (elo: number | null | undefined, date: number) => {
    if (elo == null) return;
    const idx = tierFor(elo).index;
    if (!bestOverall || idx > bestOverall.tierIndex) bestOverall = { tierIndex: idx, date };
  };
  for (const h of history) consider(h.overall[mode], h.t);
  consider((mode === 'age' ? ovAge : ovAll).overall?.elo, now);

  const computed = computeBadges({ workouts: src.workouts, bestStreak: src.wallet.bestStreak, bestOverall, knownDates: social.badgeDates, now });
  const chosen = social.badges.length ? computed.filter((b) => social.badges.includes(b.id)) : computed;
  const badges = chosen.slice(0, 6);

  const done = src.workouts.filter((w) => !w.deletedAt && w.endedAt);
  const stats: FriendCard['stats'] = {
    workouts: done.length,
    workouts4w: done.filter((w) => w.startedAt >= now - 28 * DAY).length,
    streak: src.wallet.streak,
    tonnes: totalTonnes(src.workouts),
    memberSince: social.createdAt || src.profile.createdAt || now,
  };
  if (social.share.bodyweight) {
    const bw = bodyweightAt(src.bodyweights, src.profile.bodyweightKg, now);
    if (bw.known || src.profile.bodyweightKg) stats.bodyweightKg = r1(bw.kg);
  }
  if (social.share.age) {
    const a = ageAt(src.profile.birthDate, now);
    if (a != null) stats.age = a;
  }

  const card: FriendCard = {
    v: 1,
    friendId: social.friendId,
    displayName: (social.displayName || 'Athlet').slice(0, LIMITS.name),
    status: social.status.slice(0, LIMITS.status),
    about: social.about.slice(0, LIMITS.about),
    cardColors: social.cardColors,
    equipped: social.equipped.banner === 'custom' && !(social.share.banner && opts.customBanner) ? { ...social.equipped, banner: DEFAULT_EQUIPPED.banner } : social.equipped,
    badges,
    showcase: social.showcase.filter((id) => exercises.some((e) => e.id === id)).slice(0, LIMITS.showcase),
    overall: dual(ovAge.overall?.elo, ovAll.overall?.elo),
    muscles,
    exercises,
    history,
    stats,
    updatedAt: now,
    appVersion: opts.appVersion ?? APP_VERSION,
  };
  if (social.share.avatar && opts.avatar) card.avatar = opts.avatar;
  if (social.share.banner && opts.customBanner && social.equipped.banner === 'custom') card.customBanner = opts.customBanner;
  return card;
}

/** Karte zum Teilen: Bilder nur mit Schalter, vorher neu gezeichnet (128 px Avatar, 640×256 Banner, ohne Metadaten). */
export async function buildMyCardForShare(src: CardSource, opts: Omit<BuildOptions, 'avatar' | 'customBanner'> = {}): Promise<FriendCard> {
  const social = src.profile.social;
  let avatar: string | undefined;
  let customBanner: string | undefined;
  if (social?.share.avatar && src.profile.avatar) avatar = await downscaleDataUrl(src.profile.avatar, 128, 128, 0.8).catch(() => undefined);
  if (social?.share.banner && social.customBanner && social.equipped.banner === 'custom') customBanner = await downscaleDataUrl(social.customBanner, 640, 256, 0.78).catch(() => undefined);
  return buildMyCard(src, { ...opts, avatar, customBanner });
}

// ---------------------------------------------------------------- Bilder (nur Browser)
/** Bild neu zeichnen und auf genau w×h zuschneiden (Cover). Entfernt Metadaten. Nur im Browser verfügbar. */
export async function downscaleDataUrl(source: Blob | string, maxW: number, maxH: number, quality = 0.8): Promise<string> {
  if (typeof document === 'undefined') throw new Error('Bilder können hier nicht verarbeitet werden.');
  const blob = typeof source === 'string' ? await (await fetch(source)).blob() : source;
  let img: CanvasImageSource & { width: number; height: number };
  if (typeof createImageBitmap === 'function') img = await createImageBitmap(blob);
  else {
    const el = new Image();
    const url = URL.createObjectURL(blob);
    el.src = url;
    await el.decode();
    URL.revokeObjectURL(url);
    img = el;
  }
  const scale = Math.max(maxW / img.width, maxH / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  const canvas = document.createElement('canvas');
  canvas.width = maxW;
  canvas.height = maxH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Kein Zeichenbereich');
  ctx.fillStyle = '#0E1326';
  ctx.fillRect(0, 0, maxW, maxH);
  ctx.drawImage(img, (maxW - w) / 2, (maxH - h) / 2, w, h);
  return canvas.toDataURL('image/jpeg', quality);
}

// ---------------------------------------------------------------- Kodieren
function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  let bin: string;
  try {
    bin = atob(b64);
  } catch {
    throw new CardError();
  }
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function streamBytes(input: Uint8Array, transform: GenericTransformStream, limit = Infinity): Promise<Uint8Array> {
  const stream = new Blob([input as BlobPart]).stream().pipeThrough(transform as unknown as TransformStream<Uint8Array, Uint8Array>);
  const reader = stream.getReader();
  const parts: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > limit) {
      await reader.cancel();
      throw new CardError();
    }
    parts.push(value);
  }
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

const canCompress = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

async function encodeRaw(card: FriendCard): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(card));
  if (canCompress()) return 'LRF1:' + toBase64Url(await streamBytes(json, new CompressionStream('deflate-raw')));
  return 'LRF0:' + toBase64Url(json);
}

/** Verlauf ausdünnen: jeden zweiten Punkt behalten (der letzte bleibt immer) */
function thin<T>(list: T[] | undefined): T[] | undefined {
  if (!list || list.length <= 2) return list;
  return list.filter((_, i) => (list.length - 1 - i) % 2 === 0);
}

/**
 * Karte → Code. Ohne Bilder höchstens 6 KB: Wenn nötig, werden zuerst die Übungs-Verläufe ausgedünnt,
 * dann weggelassen, danach der Gesamt-Verlauf ausgedünnt.
 */
export async function encodeCard(card: FriendCard): Promise<string> {
  const imageLen = (card.avatar?.length ?? 0) + (card.customBanner?.length ?? 0);
  let c: FriendCard = card;
  let code = await encodeRaw(c);
  const steps: ((x: FriendCard) => FriendCard)[] = [
    (x) => ({ ...x, exercises: x.exercises.map((e) => ({ ...e, history: thin(e.history) })) }),
    (x) => ({ ...x, exercises: x.exercises.map((e) => ({ ...e, history: thin(e.history) })) }),
    (x) => ({ ...x, exercises: x.exercises.map(({ history: _h, ...e }) => e) }),
    (x) => ({ ...x, history: thin(x.history) ?? [] }),
    (x) => ({ ...x, history: thin(x.history) ?? [] }),
    (x) => ({ ...x, history: x.history.map((h) => ({ ...h, muscles: {} })) }),
  ];
  for (const step of steps) {
    if (code.length - imageLen * (canCompress() ? 0.75 : 1.34) <= MAX_CODE_NO_IMAGES) break;
    c = step(c);
    code = await encodeRaw(c);
  }
  return code;
}

// ---------------------------------------------------------------- Dekodieren + prüfen
const CODE_RE = /LRF([01]):([A-Za-z0-9_-]+)/;

/** Steht irgendwo in einem Text ein Freundes-Code? (z. B. Zwischenablage, WhatsApp-Nachricht) */
export function findCode(text: string): string | null {
  const m = CODE_RE.exec(text);
  return m ? m[0] : null;
}

export async function decodeCard(text: string): Promise<FriendCard> {
  if (typeof text !== 'string' || text.length > MAX_CODE_LENGTH) throw new CardError();
  const m = CODE_RE.exec(text);
  if (!m) throw new CardError();
  let bytes = fromBase64Url(m[2]);
  if (m[1] === '1') {
    if (!canCompress()) throw new CardError('Dieses Gerät kann den Code nicht entpacken.');
    try {
      bytes = await streamBytes(bytes, new DecompressionStream('deflate-raw'), 600 * 1024);
    } catch {
      throw new CardError();
    }
  }
  let obj: unknown;
  try {
    obj = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    throw new CardError();
  }
  return validateCard(obj);
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const fail = (): never => {
  throw new CardError();
};

function str(v: unknown, max: number, optional = false): string {
  if (v === undefined && optional) return '';
  if (typeof v !== 'string' || v.length > max) return fail();
  return v;
}
function num(v: unknown, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) return fail();
  return v;
}
function elo(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  return Math.round(num(v, 0, 2000));
}
function dualElo(v: unknown): DualElo {
  if (!isObj(v)) return fail();
  return { age: elo(v.age), all: elo(v.all) };
}
function color(v: unknown): string {
  if (typeof v !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(v)) return fail();
  return v;
}
function image(v: unknown): string | undefined {
  if (v === undefined) return undefined;
  if (typeof v !== 'string' || !v.startsWith('data:image/jpeg;base64,') || v.length > MAX_IMAGE_URL || !/^[A-Za-z0-9+/=]+$/.test(v.slice(23))) return fail();
  return v;
}
function arr(v: unknown, max: number): unknown[] {
  if (!Array.isArray(v) || v.length > max) return fail();
  return v;
}
const MUSCLE_IDS = new Set<string>(MUSCLE_GROUPS.map((g) => g.id));
function muscleMap(v: unknown): Record<string, DualElo> {
  if (!isObj(v)) return fail();
  const out: Record<string, DualElo> = {};
  for (const [k, val] of Object.entries(v)) {
    if (!MUSCLE_IDS.has(k)) continue; // unbekannte Gruppen (neuere Version) ignorieren
    out[k as MuscleGroup] = dualElo(val);
  }
  return out;
}
const TIME_MAX = 4102444800000; // Jahr 2100

/** Unbekannte Cosmetics (z. B. aus einer neueren App-Version) fallen auf den Standard zurück, statt zu scheitern */
function equipped(v: unknown): EquippedCosmetics {
  if (!isObj(v)) return fail();
  const out = { ...DEFAULT_EQUIPPED };
  for (const kind of ['banner', 'frame', 'effect', 'nameStyle'] as const) {
    const id = str(v[kind], 40);
    if (cosmetic(id, kind)) out[kind] = id;
  }
  return out;
}

/** Strenge Prüfung: baut ein neues Objekt nur aus bekannten Feldern. Texte bleiben reine Texte (kein HTML). */
export function validateCard(raw: unknown): FriendCard {
  if (!isObj(raw) || raw.v !== 1) throw new CardError(isObj(raw) && typeof raw.v === 'number' && raw.v > 1 ? 'Der Code stammt aus einer neueren LiftRank-Version. Bitte die App aktualisieren.' : undefined);
  const friendId = str(raw.friendId, 20);
  if (!FRIEND_ID_RE.test(friendId)) fail();
  const colors = arr(raw.cardColors, 2);
  if (colors.length !== 2) fail();
  const stats = isObj(raw.stats) ? raw.stats : fail();
  const exercises = arr(raw.exercises, LIMITS.exercises).map((e): CardExercise => {
    if (!isObj(e)) return fail();
    const history = e.history === undefined ? undefined : arr(e.history, LIMITS.history).map((h) => (isObj(h) ? { t: num(h.t, 0, TIME_MAX), age: elo(h.age), all: elo(h.all) } : fail()));
    const key = e.standardsKey === undefined ? undefined : str(e.standardsKey, LIMITS.key);
    return {
      id: str(e.id, 80),
      name: str(e.name, LIMITS.exName),
      ...(key ? { standardsKey: key } : {}),
      weight: num(e.weight, 0, 2000),
      reps: Math.round(num(e.reps, 0, 100)),
      e1rm: num(e.e1rm, 0, 3000),
      elo: dualElo(e.elo),
      date: num(e.date, 0, TIME_MAX),
      ...(history ? { history } : {}),
    };
  });
  const card: FriendCard = {
    v: 1,
    friendId,
    displayName: str(raw.displayName, LIMITS.name),
    status: str(raw.status, LIMITS.status, true),
    about: str(raw.about, LIMITS.about, true),
    cardColors: [color(colors[0]), color(colors[1])],
    equipped: equipped(raw.equipped),
    badges: arr(raw.badges, LIMITS.badges).map((b) => (isObj(b) ? { id: str(b.id, 40), date: num(b.date, 0, TIME_MAX) } : fail())),
    showcase: arr(raw.showcase, LIMITS.showcase).map((x) => str(x, 80)),
    overall: dualElo(raw.overall),
    muscles: muscleMap(raw.muscles),
    exercises,
    history: arr(raw.history, LIMITS.history).map((h) => (isObj(h) ? { t: num(h.t, 0, TIME_MAX), overall: dualElo(h.overall), muscles: muscleMap(h.muscles) } : fail())),
    stats: {
      workouts: Math.round(num(stats.workouts, 0, 100000)),
      workouts4w: Math.round(num(stats.workouts4w, 0, 1000)),
      streak: Math.round(num(stats.streak, 0, 100000)),
      tonnes: num(stats.tonnes, 0, 1e7),
      memberSince: num(stats.memberSince, 0, TIME_MAX),
      ...(stats.bodyweightKg !== undefined ? { bodyweightKg: num(stats.bodyweightKg, 20, 400) } : {}),
      ...(stats.age !== undefined ? { age: Math.round(num(stats.age, 5, 120)) } : {}),
    },
    updatedAt: num(raw.updatedAt, 0, TIME_MAX),
    appVersion: str(raw.appVersion, 20),
  };
  if (!card.displayName.trim()) fail();
  const avatar = image(raw.avatar);
  const banner = image(raw.customBanner);
  if (avatar) card.avatar = avatar;
  if (banner) card.customBanner = banner;
  if (card.equipped.banner === 'custom' && !card.customBanner) card.equipped = { ...card.equipped, banner: DEFAULT_EQUIPPED.banner };
  return card;
}
