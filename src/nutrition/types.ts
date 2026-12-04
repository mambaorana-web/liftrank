/**
 * Ernährung – Datentypen. Nährwerte immer pro 100 g (bzw. 100 ml bei unit = 'ml').
 * Die Lebensmittel-Datenbank liegt in data/foods/*.json und wird von scripts/build-foods.ts geprüft und gebündelt.
 */
export type FoodCategory =
  | 'fleisch'
  | 'gefluegel'
  | 'wurst'
  | 'fisch'
  | 'eier'
  | 'milch'
  | 'kaese'
  | 'pflanzlich-protein'
  | 'getreide'
  | 'fruehstueck'
  | 'brot'
  | 'backwaren'
  | 'nudeln-reis'
  | 'kartoffeln'
  | 'gemuese'
  | 'obst'
  | 'huelsenfruechte'
  | 'nuesse-samen'
  | 'fette-oele'
  | 'saucen-gewuerze'
  | 'suesses'
  | 'snacks'
  | 'getraenke'
  | 'fertiggerichte'
  | 'fast-food'
  | 'supplements';

export const FOOD_CATEGORY_LABEL: Record<FoodCategory, string> = {
  fleisch: 'Fleisch',
  gefluegel: 'Geflügel',
  wurst: 'Wurst & Aufschnitt',
  fisch: 'Fisch & Meeresfrüchte',
  eier: 'Eier',
  milch: 'Milch & Joghurt',
  kaese: 'Käse',
  'pflanzlich-protein': 'Tofu & Fleischersatz',
  getreide: 'Getreide & Mehl',
  fruehstueck: 'Müsli & Frühstück',
  brot: 'Brot & Brötchen',
  backwaren: 'Kuchen & Gebäck',
  'nudeln-reis': 'Nudeln & Reis',
  kartoffeln: 'Kartoffeln',
  gemuese: 'Gemüse',
  obst: 'Obst',
  huelsenfruechte: 'Hülsenfrüchte',
  'nuesse-samen': 'Nüsse & Samen',
  'fette-oele': 'Fette & Öle',
  'saucen-gewuerze': 'Saucen & Aufstriche',
  suesses: 'Süßes',
  snacks: 'Snacks',
  getraenke: 'Getränke',
  fertiggerichte: 'Fertiggerichte',
  'fast-food': 'Fast Food',
  supplements: 'Supplements',
};

export type FoodTag = 'vegan' | 'vegetarisch' | 'laktosefrei' | 'glutenfrei' | 'nuss' | 'fisch' | 'schwein' | 'ei' | 'soja' | 'alkohol';

export interface Portion {
  label: string; // z. B. "1 Stück (60 g)", "1 Scheibe", "1 EL"
  g: number;
}

export interface Food {
  id: string; // kebab-case, eindeutig, z. B. "haehnchenbrust-roh"
  name: string; // Deutsch, z. B. "Hähnchenbrust, roh"
  category: FoodCategory;
  unit?: 'g' | 'ml';
  kcal: number;
  protein: number;
  carbs: number;
  sugar?: number;
  fat: number;
  satFat?: number;
  fiber: number;
  salt?: number;
  portions: Portion[];
  tags: FoodTag[];
  aliases?: string[];
  /** Herkunft der Werte, z. B. "USDA FDC 171477" oder "typischer Mittelwert" */
  source?: string;
  /** Nur für Open-Food-Facts- und eigene Lebensmittel */
  brand?: string;
  barcode?: string;
  custom?: boolean;
}

export type MealSlot = 'fruehstueck' | 'mittag' | 'abend' | 'snack';
export const MEAL_SLOTS: { id: MealSlot; label: string }[] = [
  { id: 'fruehstueck', label: 'Frühstück' },
  { id: 'mittag', label: 'Mittagessen' },
  { id: 'abend', label: 'Abendessen' },
  { id: 'snack', label: 'Snacks' },
];

/** Mahlzeiten-Vorlage für den automatischen Ernährungsplan. */
export interface MealTemplate {
  id: string;
  name: string;
  slots: MealSlot[];
  items: { foodId: string; g: number; scalable?: boolean }[];
  prepMin: number;
  steps?: string[];
}

export type Goal = 'abnehmen' | 'halten' | 'aufbauen';
export type DietType = 'alles' | 'vegetarisch' | 'vegan' | 'pescetarisch';

export interface NutritionProfile {
  goal: Goal;
  targetWeightKg?: number | null;
  /** kg pro Woche (positiv = zunehmen, negativ = abnehmen) */
  rateKgPerWeek: number;
  pal: number; // Aktivitätsfaktor ohne Training (1,2 … 1,9)
  trainingDaysPerWeek: number;
  diet: DietType;
  exclude: FoodTag[]; // z. B. ['nuss', 'schwein']
  lactoseFree: boolean;
  glutenFree: boolean;
  mealsPerDay: 3 | 4 | 5;
  waterGoalMl: number;
  proteinPerKg: number; // g/kg
  /** Körperfettanteil in % (optional) */
  bodyFatPct?: number | null;
}

export interface LogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  slot: MealSlot;
  foodId: string;
  g: number;
  /** Schnappschuss für OFF-/eigene Lebensmittel, damit Einträge stabil bleiben */
  food?: Food;
  createdAt: number;
  quick?: { label: string; kcal: number; protein: number; carbs: number; fat: number };
}
