/**
 * Profilkarte, Cosmetics und Freunde (Auftrag: docs/prompts/2026-12-06-profil-und-freunde.md).
 * Gemeinsame Typen für Daten (src/social/*) und Oberfläche (src/ui/social/*).
 */

export type CosmeticKind = 'banner' | 'frame' | 'effect' | 'nameStyle';

export interface CosmeticDef {
  id: string;
  kind: CosmeticKind;
  name: string;
  desc: string;
  /** Coin-Preis; 0 = gratis; null = nicht kaufbar (nur über Bedingung) */
  price: number | null;
  /** Freischaltung über Leistung statt Kauf */
  unlock?: { type: 'overallTier'; tierId: string } | { type: 'streak'; days: number } | { type: 'workouts'; count: number };
  animated: boolean;
}

export interface EquippedCosmetics {
  banner: string;
  frame: string;
  effect: string;
  nameStyle: string;
}

export interface ShareToggles {
  avatar: boolean;
  banner: boolean;
  bodyweight: boolean;
  age: boolean;
}

/** Eigenes Social-Profil (liegt in profile.social) */
export interface SocialProfile {
  /** zufällig, z. B. „LR-7K3P-9QX2“ */
  friendId: string;
  displayName: string;
  status: string;
  about: string;
  /** zwei Akzentfarben der Karte (#RRGGBB) */
  cardColors: [string, string];
  equipped: EquippedCosmetics;
  /** eigenes Banner-Bild (Data-URL, JPEG 1280×512) – nur wenn banner === 'custom' */
  customBanner?: string;
  /** ausgewählte, sichtbare Abzeichen (max. 6) */
  badges: string[];
  /** Datum des ersten Erreichens je Abzeichen-ID */
  badgeDates: Record<string, number>;
  /** Rang-Vitrine: bis zu 3 Übungs-IDs */
  showcase: string[];
  share: ShareToggles;
  createdAt: number;
}

export type CompareMode = 'age' | 'all';

/** Elo-Wert in beiden Vergleichsgruppen */
export interface DualElo {
  age: number | null;
  all: number | null;
}

export interface CardExercise {
  /** Übungs-ID beim Absender (nur zur Zuordnung der Vitrine) */
  id: string;
  name: string;
  standardsKey?: string;
  /** Eingabe-Gewicht des Bestsatzes (letzte 3 Wochen, sonst Allzeit) */
  weight: number;
  reps: number;
  e1rm: number;
  elo: DualElo;
  date: number;
  /** wöchentliche Elo-Punkte (Modus des Absenders zum Zeitpunkt des Teilens ist egal – beide Modi) */
  history?: { t: number; age: number | null; all: number | null }[];
}

/** Das, was zwischen Freunden ausgetauscht wird (siehe Auftrag §3.4) */
export interface FriendCard {
  v: 1;
  friendId: string;
  displayName: string;
  status: string;
  about: string;
  cardColors: [string, string];
  equipped: EquippedCosmetics;
  /** Data-URL (JPEG), nur mit Schalter */
  avatar?: string;
  customBanner?: string;
  badges: { id: string; date: number }[];
  showcase: string[];
  overall: DualElo;
  muscles: Record<string, DualElo>;
  exercises: CardExercise[];
  /** wöchentliche Punkte (bis 26 Wochen): Gesamt und je Muskelgruppe */
  history: { t: number; overall: DualElo; muscles: Record<string, DualElo> }[];
  stats: {
    workouts: number;
    workouts4w: number;
    streak: number;
    tonnes: number;
    memberSince: number;
    bodyweightKg?: number;
    age?: number;
  };
  updatedAt: number;
  appVersion: string;
}

export interface FriendEntry {
  id: string;
  card: FriendCard;
  nickname?: string;
  addedAt: number;
  updatedAt: number;
}

/** Einheitliche Sicht für die Profilkarte – eigene und fremde Karten sehen gleich aus */
export interface ProfileCardView {
  displayName: string;
  friendId: string;
  status: string;
  about: string;
  cardColors: [string, string];
  equipped: EquippedCosmetics;
  avatar?: string;
  customBanner?: string;
  badges: { id: string; date: number }[];
  showcase: { name: string; weight: number; reps: number; elo: number | null }[];
  overallElo: number | null;
  workouts: number;
  streak: number;
  memberSince: number;
  /** „Stand: …“ bei Freunden */
  updatedAt?: number;
  isMe: boolean;
}

export interface BadgeDef {
  id: string;
  name: string;
  desc: string;
  /** Emoji oder Emblem-Schlüssel („tier:gold“) */
  icon: string;
}
