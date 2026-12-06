/** Coin-Shop-Katalog (Preise siehe docs/prompts/2026-12-03-coins-und-shop.md §2). */
import { COSMETICS, cosmeticKey } from '../social/cosmetics';
import type { CosmeticKind } from '../social/types';

/** Profil-Cosmetics (seit 2.8) laufen über denselben Kauf; ihre Shop-ID ist „kind:id“ (z. B. „banner:carbon“). */
export type ItemKind = 'theme' | 'logo' | 'widget' | 'extra' | CosmeticKind;

export interface ShopItem {
  id: string;
  kind: ItemKind;
  name: string;
  desc: string;
  price: number;
}

export const DEFAULT_THEME = 'monaco';
export const DEFAULT_LOGO = 'klassik';

export const CATALOG: ShopItem[] = [
  { id: 'monaco', kind: 'theme', name: 'Monaco bei Nacht', desc: 'Mitternachtsblau, Pflaume und Champagner-Gold.', price: 0 },
  { id: 'polar', kind: 'theme', name: 'Polarlicht', desc: 'Eisiges Tiefblau, Chrom-Akzente und tanzende Nordlichter.', price: 350 },
  { id: 'emerald', kind: 'theme', name: 'Smaragd-Club', desc: 'Racing-Grün, Messing und Art-déco-Linien.', price: 450 },
  { id: 'carbon', kind: 'theme', name: 'Carbon Rosso', desc: 'Carbon-Gewebe, Rennrot und Silber – pure Motorsport.', price: 550 },

  { id: 'klassik', kind: 'logo', name: 'Klassik', desc: 'Gold-Sechseck mit Rangwinkeln.', price: 0 },
  { id: 'blitz', kind: 'logo', name: 'Carbon-Blitz', desc: 'Roter Blitz auf Carbon-Schild.', price: 120 },
  { id: 'krone', kind: 'logo', name: 'Chrom-Krone', desc: 'Polierte Krone im Kreis auf Schwarz.', price: 180 },
  { id: 'lorbeer', kind: 'logo', name: 'Lorbeer', desc: 'Goldener Lorbeerkranz mit Monogramm auf Smaragd.', price: 250 },

  { id: 'ringe', kind: 'widget', name: 'Wochenringe', desc: 'Trainings, Arbeitssätze und Login-Tage dieser Woche als Ringe.', price: 150 },
  { id: 'ziel', kind: 'widget', name: 'Nächstes Ziel', desc: 'Die drei Übungen, die ihrer nächsten Stufe am nächsten sind.', price: 200 },
  { id: 'uhr', kind: 'widget', name: 'Rang-Uhr', desc: 'Chronographen-Zifferblatt mit deiner Gesamt-Elo.', price: 300 },

  { id: 'schutz', kind: 'extra', name: 'Streak-Schutz', desc: 'Rettet deine Streak für einen verpassten Tag. Höchstens 2 auf Vorrat.', price: 75 },

  // Profil-Cosmetics: nur kaufbare (price > 0); gratis und Rang-Belohnungen stehen nicht im Shop
  ...COSMETICS.filter((c) => c.price != null && c.price > 0).map((c): ShopItem => ({ id: cosmeticKey(c), kind: c.kind, name: c.name, desc: c.desc, price: c.price as number })),
];

export function item(id: string): ShopItem | undefined {
  return CATALOG.find((i) => i.id === id);
}

export function isFree(id: string): boolean {
  return (item(id)?.price ?? 1) === 0;
}
