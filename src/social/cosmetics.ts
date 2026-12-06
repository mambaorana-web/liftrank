/**
 * Cosmetics für die Profilkarte (Auftrag: docs/prompts/2026-12-06-profil-und-freunde.md §2).
 * Alle Designs sind eigene Entwürfe; Namen bewusst eigenständig (kein Fremdmaterial).
 * Preise nach §2.3: statische Banner 100–200, animierte 300–500, Rahmen 150–400, Effekte 250–600, Namensstile 100–300.
 * price 0 = gratis, price null = nicht kaufbar (nur über `unlock`).
 */
import { TIERS, tierFor } from '../ranking/tiers';
import type { CosmeticDef, CosmeticKind, EquippedCosmetics } from './types';

export const COSMETICS: CosmeticDef[] = [
  // ---------------------------------------------------------------- Banner
  { id: 'monaco', kind: 'banner', name: 'Monaco', desc: 'Mitternachtsblau, Pflaume und ein Hauch Champagner.', price: 0, animated: false },
  { id: 'custom', kind: 'banner', name: 'Eigenes Bild', desc: 'Ein Foto aus deiner Mediathek, zugeschnitten auf das Banner.', price: 0, animated: false },
  { id: 'marmor', kind: 'banner', name: 'Marmor', desc: 'Weißer Marmor mit goldenen Adern.', price: 120, animated: false },
  { id: 'carbon', kind: 'banner', name: 'Carbon', desc: 'Carbon-Gewebe mit rotem Rennstreifen.', price: 150, animated: false },
  { id: 'smaragd', kind: 'banner', name: 'Smaragd-Linien', desc: 'Art-déco-Linien in Messing auf Racing-Grün.', price: 180, animated: false },
  { id: 'nordlicht', kind: 'banner', name: 'Nordlicht', desc: 'Grün-violette Lichtbänder, die langsam wehen.', price: 350, animated: true },
  { id: 'goldfunken', kind: 'banner', name: 'Gold-Funken', desc: 'Aufsteigende Goldfunken auf Nachtblau.', price: 320, animated: true },
  { id: 'neongym', kind: 'banner', name: 'Neon-Gym', desc: 'Pulsierendes Neonraster wie eine Hantelbank bei Nacht.', price: 400, animated: true },
  { id: 'sternennacht', kind: 'banner', name: 'Sternennacht', desc: 'Funkelnde Sterne und eine vorbeiziehende Sternschnuppe.', price: 380, animated: true },
  { id: 'lavastrom', kind: 'banner', name: 'Lavastrom', desc: 'Glühende Lava, die durch dunkles Gestein fließt.', price: 480, animated: true },

  // ---------------------------------------------------------------- Avatar-Rahmen
  { id: 'kein', kind: 'frame', name: 'Ohne Rahmen', desc: 'Schlicht, nur die Gold-Haarlinie.', price: 0, animated: false },
  { id: 'goldring', kind: 'frame', name: 'Goldring', desc: 'Polierter Goldring mit feinem Glanz.', price: 150, animated: false },
  { id: 'pulsring', kind: 'frame', name: 'Pulsring', desc: 'Ein Ring, der im Herzschlag-Takt leuchtet.', price: 220, animated: true },
  { id: 'orbit', kind: 'frame', name: 'Orbit', desc: 'Zwei Lichtpunkte kreisen um dein Bild.', price: 280, animated: true },
  { id: 'flammenkranz', kind: 'frame', name: 'Flammenkranz', desc: 'Züngelnde Flammen rund um den Avatar.', price: 380, animated: true },
  { id: 'lorbeer', kind: 'frame', name: 'Lorbeer', desc: 'Goldener Siegerkranz.', price: 260, animated: false },
  { id: 'platinkranz', kind: 'frame', name: 'Platin-Kranz', desc: 'Nur für Gesamtrang Platin oder höher.', price: null, unlock: { type: 'overallTier', tierId: 'platin' }, animated: false },
  { id: 'diamantfacette', kind: 'frame', name: 'Diamant-Facette', desc: 'Geschliffene Facetten, nur ab Gesamtrang Diamant.', price: null, unlock: { type: 'overallTier', tierId: 'diamant' }, animated: true },
  { id: 'drachenschwinge', kind: 'frame', name: 'Drachenschwinge', desc: 'Schwingen aus Glut – nur für Legenden.', price: null, unlock: { type: 'overallTier', tierId: 'legende' }, animated: true },
  { id: 'serienglut', kind: 'frame', name: 'Serien-Glut', desc: 'Glimmender Ring für eine Serie von 30 Tagen.', price: null, unlock: { type: 'streak', days: 30 }, animated: true },

  // ---------------------------------------------------------------- Profileffekte
  { id: 'kein', kind: 'effect', name: 'Kein Effekt', desc: 'Ruhige Karte ohne Bewegung.', price: 0, animated: false },
  { id: 'goldregen', kind: 'effect', name: 'Goldregen', desc: 'Feiner Goldstaub rieselt über die Karte.', price: 300, animated: true },
  { id: 'funkenflug', kind: 'effect', name: 'Funkenflug', desc: 'Funken steigen von unten auf.', price: 350, animated: true },
  { id: 'nebel', kind: 'effect', name: 'Nebel', desc: 'Langsamer Bodennebel zieht durch.', price: 260, animated: true },
  { id: 'sternschnuppen', kind: 'effect', name: 'Sternschnuppen', desc: 'Sternschnuppen ziehen quer über die Karte.', price: 450, animated: true },
  { id: 'konfettipuls', kind: 'effect', name: 'Konfetti-Puls', desc: 'Ein kurzer Konfetti-Stoß beim Öffnen, danach leises Glitzern.', price: 580, animated: true },

  // ---------------------------------------------------------------- Namensstile
  { id: 'elfenbein', kind: 'nameStyle', name: 'Elfenbein', desc: 'Der klassische Ton der App.', price: 0, animated: false },
  { id: 'gold', kind: 'nameStyle', name: 'Gold', desc: 'Champagner-Gold, ruhig und edel.', price: 100, animated: false },
  { id: 'champagner', kind: 'nameStyle', name: 'Champagner-Verlauf', desc: 'Verlauf von Elfenbein zu Gold.', price: 160, animated: false },
  { id: 'polarlicht', kind: 'nameStyle', name: 'Polarlicht-Schimmer', desc: 'Türkis-violetter Schimmer, der über den Namen wandert.', price: 260, animated: true },
  { id: 'glut', kind: 'nameStyle', name: 'Glut', desc: 'Glühender Verlauf, der leise flackert.', price: 300, animated: true },
];

export const DEFAULT_EQUIPPED: EquippedCosmetics = { banner: 'monaco', frame: 'kein', effect: 'kein', nameStyle: 'elfenbein' };

/** Eindeutiger Schlüssel im Shop/Wallet: Art + ID, weil „kein“ in zwei Arten vorkommt */
export function cosmeticKey(def: Pick<CosmeticDef, 'kind' | 'id'>): string {
  return `${def.kind}:${def.id}`;
}

/** Sucht nach ID (optional eingeschränkt auf eine Art). Ohne Art gewinnt der erste Treffer. */
export function cosmetic(id: string, kind?: CosmeticKind): CosmeticDef | undefined {
  if (id.includes(':')) {
    const [k, i] = id.split(':') as [CosmeticKind, string];
    return COSMETICS.find((c) => c.kind === k && c.id === i);
  }
  return COSMETICS.find((c) => c.id === id && (!kind || c.kind === kind));
}

export function cosmeticsOf(kind: CosmeticKind): CosmeticDef[] {
  return COSMETICS.filter((c) => c.kind === kind);
}

export interface CosmeticCtx {
  /** wallet.owned (enthält Shop-Schlüssel „kind:id“) */
  owned: string[];
  /** höchster je erreichter Gesamtrang (Index in TIERS), −1 = noch keiner */
  bestOverallTierIndex: number;
  /** beste Login-Serie in Tagen */
  streak: number;
  workouts: number;
}

export function isUnlocked(def: CosmeticDef, ctx: CosmeticCtx): boolean {
  if (def.unlock) {
    const u = def.unlock;
    if (u.type === 'overallTier') return ctx.bestOverallTierIndex >= TIERS.findIndex((t) => t.id === u.tierId);
    if (u.type === 'streak') return ctx.streak >= u.days;
    return ctx.workouts >= u.count;
  }
  if (def.price === 0) return true;
  return ctx.owned.includes(cosmeticKey(def));
}

/** Text zur Bedingung, solange sie nicht erfüllt ist (sonst null). Kaufbare Teile: null. */
export function unlockProgress(def: CosmeticDef, ctx: CosmeticCtx, currentOverallElo?: number | null): string | null {
  if (!def.unlock || isUnlocked(def, ctx)) return null;
  const u = def.unlock;
  if (u.type === 'overallTier') {
    const t = TIERS.find((x) => x.id === u.tierId);
    const now = currentOverallElo != null ? tierFor(currentOverallElo).label : ctx.bestOverallTierIndex >= 0 ? TIERS[ctx.bestOverallTierIndex].name : null;
    return `${t?.name ?? u.tierId}-Rang erreichen – ${now ? `du bist ${now}` : 'du hast noch keinen Gesamtrang'}`;
  }
  if (u.type === 'streak') return `Serie von ${u.days} Tagen erreichen – deine beste: ${ctx.streak}`;
  return `${u.count} Trainings abschließen – du hast ${ctx.workouts}`;
}

/** Ausgerüstete IDs absichern: Unbekanntes oder nicht Freigeschaltetes fällt auf den Standard zurück. */
export function sanitizeEquipped(eq: Partial<EquippedCosmetics> | undefined, ctx?: CosmeticCtx): EquippedCosmetics {
  const out = { ...DEFAULT_EQUIPPED };
  for (const kind of ['banner', 'frame', 'effect', 'nameStyle'] as const) {
    const id = eq?.[kind];
    if (!id) continue;
    const def = cosmetic(id, kind);
    if (def && (!ctx || isUnlocked(def, ctx))) out[kind] = id;
  }
  return out;
}
