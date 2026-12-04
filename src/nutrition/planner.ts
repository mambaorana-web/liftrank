/**
 * Automatischer Ernährungsplan (siehe Masterplan §2.3).
 *  - Mahlzeiten-Vorlagen werden nach Ernährungsform/Ausschlüssen gefiltert
 *  - pro Mahlzeit wird die Vorlage gewählt, deren Protein-Anteil dem Ziel am nächsten kommt (zufällig unter den besten, Seed = Wochenstart)
 *  - skalierbare Zutaten werden auf das Kalorienziel der Mahlzeit gestreckt/gestaucht und auf 5 g gerundet
 *  - Abwechslung: Vorlage max. 2× pro Woche, nie an zwei Tagen hintereinander in derselben Mahlzeit
 *  - Ausgleich: Nach dem Skalieren wird der Tag mit der größten skalierbaren Zutat auf ±5 % kcal nachjustiert
 */
import { add, nutrientsFor, ZERO, type Nutrients } from './foodmath';
import type { DietType, Food, FoodTag, MealSlot, MealTemplate } from './types';

export interface PlanPrefs {
  diet: DietType;
  exclude: FoodTag[];
  lactoseFree: boolean;
  glutenFree: boolean;
  mealsPerDay: 3 | 4 | 5;
}

export interface PlannedItem {
  foodId: string;
  g: number;
  scalable?: boolean;
}
export interface PlannedMeal {
  slot: MealSlot;
  templateId: string;
  name: string;
  items: PlannedItem[];
  n: Nutrients;
  target: number;
  prepMin?: number;
  steps?: string[];
}
export interface PlannedDay {
  date: string;
  meals: PlannedMeal[];
  n: Nutrients;
  targetKcal: number;
}

/** Anteil am Tagesziel je Mahlzeit. Bei 5 Mahlzeiten zwei Snacks (snack, snack). */
export function slotShares(meals: 3 | 4 | 5): { slot: MealSlot; share: number }[] {
  if (meals === 3) return [{ slot: 'fruehstueck', share: 0.3 }, { slot: 'mittag', share: 0.35 }, { slot: 'abend', share: 0.35 }];
  if (meals === 4) return [{ slot: 'fruehstueck', share: 0.25 }, { slot: 'mittag', share: 0.3 }, { slot: 'snack', share: 0.15 }, { slot: 'abend', share: 0.3 }];
  return [{ slot: 'fruehstueck', share: 0.22 }, { slot: 'snack', share: 0.1 }, { slot: 'mittag', share: 0.28 }, { slot: 'snack', share: 0.12 }, { slot: 'abend', share: 0.28 }];
}

export function foodAllowed(f: Food, p: PlanPrefs): boolean {
  const t = new Set(f.tags);
  if (p.diet === 'vegan' && !t.has('vegan')) return false;
  if (p.diet === 'vegetarisch' && !t.has('vegetarisch')) return false;
  if (p.diet === 'pescetarisch' && !t.has('vegetarisch') && !t.has('fisch')) return false;
  if (p.lactoseFree && !t.has('laktosefrei') && !t.has('vegan')) return false;
  if (p.glutenFree && !t.has('glutenfrei')) return false;
  for (const x of p.exclude) if (t.has(x)) return false;
  return true;
}

export function templateAllowed(m: MealTemplate, foods: Map<string, Food>, p: PlanPrefs): boolean {
  return m.items.every((i) => {
    const f = foods.get(i.foodId);
    return !!f && foodAllowed(f, p);
  });
}

export function templateNutrients(m: MealTemplate, foods: Map<string, Food>, scale = 1): Nutrients {
  return m.items.reduce((acc, i) => {
    const f = foods.get(i.foodId);
    return f ? add(acc, nutrientsFor(f, i.scalable ? i.g * scale : i.g)) : acc;
  }, ZERO);
}

const round5 = (g: number) => Math.max(5, Math.round(g / 5) * 5);
const MAX_ITEM_G = 450;

/** Skaliert eine Vorlage auf ein Kalorienziel. */
export function scaleTemplate(m: MealTemplate, foods: Map<string, Food>, targetKcal: number, slot: MealSlot): PlannedMeal {
  let fixed = 0;
  let protK = 0; // skalierbare Proteinquellen (≥ 35 % der kcal aus Protein)
  let otherK = 0; // skalierbare Kohlenhydrat-/Fettquellen
  const isProt = (f: Food) => f.kcal > 0 && (f.protein * 4) / f.kcal >= 0.35;
  for (const i of m.items) {
    const f = foods.get(i.foodId);
    if (!f) continue;
    const k = (f.kcal * i.g) / 100;
    if (!i.scalable) fixed += k;
    else if (isProt(f)) protK += k;
    else otherK += k;
  }
  const scalable = protK + otherK;
  const s = scalable > 0 ? Math.min(2.5, Math.max(0.4, (targetKcal - fixed) / scalable)) : 1;
  // Bei großen Portionen Proteinquellen nur bis 1,5× vergrößern, den Rest über Beilagen/Fette decken –
  // sonst landen hohe Kalorienziele bei 250 g Protein und mehr.
  let sp = s;
  let so = s;
  if (s > 1.5 && protK > 0 && otherK > 0) {
    sp = 1.5;
    so = Math.min(3.5, Math.max(0.4, (targetKcal - fixed - protK * sp) / otherK));
  }
  const items = m.items.map((i) => {
    const f = foods.get(i.foodId);
    const k = i.scalable ? (f && isProt(f) ? sp : so) : 1;
    return { foodId: i.foodId, g: i.scalable ? Math.min(MAX_ITEM_G, round5(i.g * k)) : i.g, scalable: i.scalable };
  });
  const n = items.reduce((acc, i) => {
    const f = foods.get(i.foodId);
    return f ? add(acc, nutrientsFor(f, i.g)) : acc;
  }, ZERO);
  return { slot, templateId: m.id, name: m.name, items, n, target: targetKcal, prepMin: m.prepMin, steps: m.steps };
}

/** Reproduzierbarer Zufall (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedFrom(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export interface DayTargets {
  date: string;
  kcal: number;
  protein: number;
}

export function planWeek(
  templates: MealTemplate[],
  foods: Map<string, Food>,
  days: DayTargets[],
  prefs: PlanPrefs,
  seed: string,
  locked: Record<string, string> = {}, // "date|index" → templateId (getauschte/fixierte Mahlzeiten)
): PlannedDay[] {
  const allowed = templates.filter((t) => templateAllowed(t, foods, prefs));
  const uses = new Map<string, number>();
  let yesterday = new Set<string>();
  const shares = slotShares(prefs.mealsPerDay);
  const out: PlannedDay[] = [];

  for (const day of days) {
    const meals: PlannedMeal[] = [];
    shares.forEach(({ slot, share }, idx) => {
      // Eigener Zufallsstrom pro Tag und Mahlzeit: Tauschen oder Zieländerungen verändern keine anderen Mahlzeiten
      const rand = rng(seedFrom(`${seed}|${day.date}|${idx}`));
      const target = day.kcal * share;
      // Protein-Ziel dynamisch: was nach den bisherigen Mahlzeiten noch fehlt, verteilt auf die restlichen Kalorien
      const doneP = meals.reduce((a, m) => a + m.n.protein, 0);
      const doneK = meals.reduce((a, m) => a + m.n.kcal, 0);
      const restK = Math.max(1, day.kcal - doneK);
      const proteinShare = Math.min(0.5, Math.max(0.08, ((day.protein - doneP) * 4) / restK));
      const key = `${day.date}|${idx}`;
      const lockedT = locked[key] ? allowed.find((t) => t.id === locked[key]) : undefined;
      let pick = lockedT;
      if (!pick) {
        let forSlot = allowed.filter((t) => t.slots.includes(slot));
        // Kein passendes Gericht für diese Mahlzeit (z. B. vegan + glutenfrei + ohne Soja beim Frühstück): Ersatz aus anderen Mahlzeiten
        if (!forSlot.length) forSlot = allowed.filter((t) => (slot === 'snack' ? t.slots.includes('fruehstueck') : !t.slots.includes('snack') || slot === 'fruehstueck'));
        const notToday = (t: MealTemplate) => !meals.some((m) => m.templateId === t.id);
        const notYesterday = (t: MealTemplate) => !yesterday.has(t.id);
        // Gestufte Lockerung: erst alle Regeln, dann Wochenlimit lockern, zuletzt nur „nicht heute schon“
        let base = forSlot.filter((t) => (uses.get(t.id) ?? 0) < 2 && notYesterday(t) && notToday(t));
        if (!base.length) base = forSlot.filter((t) => notYesterday(t) && notToday(t));
        if (!base.length) base = forSlot.filter(notToday);
        const minUse = Math.min(...base.map((t) => uses.get(t.id) ?? 0));
        if (base.length > 4) base = base.filter((t) => (uses.get(t.id) ?? 0) <= minUse + 1);
        const cands = base
          .map((t) => {
            const pm = scaleTemplate(t, foods, target, slot);
            const pShare = pm.n.kcal > 0 ? (pm.n.protein * 4) / pm.n.kcal : 0;
            const fit = Math.abs(pm.n.kcal - target) / target;
            return { t, score: Math.abs(pShare - proteinShare) * 1.6 + fit * 0.8 + rand() * 0.04 };
          })
          .sort((a, b) => a.score - b.score);
        const pool = cands.slice(0, 4);
        pick = pool.length ? pool[Math.floor(rand() * pool.length)].t : forSlot[0];
      }
      if (!pick) return;
      uses.set(pick.id, (uses.get(pick.id) ?? 0) + 1);
      meals.push(scaleTemplate(pick, foods, target, slot));
    });
    balanceDay(meals, foods, day.kcal, day.protein);
    yesterday = new Set(meals.map((m) => m.templateId));
    const n = meals.reduce((acc, m) => add(acc, m.n), ZERO);
    out.push({ date: day.date, meals, n, targetKcal: day.kcal });
  }
  return out;
}

/**
 * Feinjustierung eines Tages: abwechselnd Protein in den Zielkorridor (90–120 %) bringen und die Kalorien auf ±3 %.
 * Es werden nur skalierbare Zutaten verändert, höchstens bis MAX_ITEM_G.
 */
function balanceDay(meals: PlannedMeal[], foods: Map<string, Food>, target: number, proteinTarget = 0) {
  type Ref = { m: PlannedMeal; i: number; f: Food };
  const items = (): Ref[] => {
    const out: Ref[] = [];
    for (const m of meals)
      m.items.forEach((it, i) => {
        const f = foods.get(it.foodId);
        if (f && it.scalable && f.kcal >= 20) out.push({ m, i, f });
      });
    return out;
  };
  const pd = (f: Food) => (f.protein * 4) / f.kcal;
  const setG = (r: Ref, g: number) => {
    r.m.items[r.i] = { ...r.m.items[r.i], g: Math.min(MAX_ITEM_G, Math.max(10, round5(g))) };
    r.m.n = r.m.items.reduce((acc, it) => {
      const ff = foods.get(it.foodId);
      return ff ? add(acc, nutrientsFor(ff, it.g)) : acc;
    }, ZERO);
  };
  let lastWasProtein = false;
  for (let iter = 0; iter < 24; iter++) {
    const kcal = meals.reduce((a, m) => a + m.n.kcal, 0);
    const prot = meals.reduce((a, m) => a + m.n.protein, 0);
    const diff = target - kcal;
    const kcalOk = Math.abs(diff) <= target * 0.03;
    const pHigh = proteinTarget > 0 && prot > proteinTarget * 1.2;
    const pLow = proteinTarget > 0 && prot < proteinTarget * 0.9;
    if (kcalOk && ((!pHigh && !pLow) || iter >= 18)) return;
    const list = items();
    if (!list.length) return;
    // In den letzten Runden zählen nur noch die Kalorien
    if ((pHigh || pLow) && (!lastWasProtein || kcalOk) && iter < 18) {
      lastWasProtein = true;
      if (pHigh) {
        // Zutat mit den meisten Gramm Protein kürzen (bis ~110 %, höchstens halbieren)
        const cand = list.filter((r) => pd(r.f) >= 0.25 && r.m.items[r.i].g > 15).sort((a, b) => b.f.protein * b.m.items[b.i].g - a.f.protein * a.m.items[a.i].g)[0];
        if (cand) {
          const g = cand.m.items[cand.i].g;
          const cut = Math.min(g * 0.5, ((prot - proteinTarget * 1.1) / Math.max(1, cand.f.protein)) * 100);
          setG(cand, g - cut);
          continue;
        }
      } else {
        // proteinreichste Zutat vergrößern (bis ~100 %, höchstens verdoppeln)
        const cand = list.filter((r) => pd(r.f) >= 0.25 && r.m.items[r.i].g < MAX_ITEM_G).sort((a, b) => pd(b.f) - pd(a.f))[0];
        if (cand) {
          const g = cand.m.items[cand.i].g;
          const add_ = Math.min(g, ((proteinTarget - prot) / Math.max(1, cand.f.protein)) * 100);
          setG(cand, g + add_);
          continue;
        }
      }
    }
    lastWasProtein = false;
    if (kcalOk) return;
    // Kalorien ausgleichen – bevorzugt über Zutaten, die das Protein nicht in die falsche Richtung schieben
    const score = (r: Ref) => {
      const k = (r.f.kcal * r.m.items[r.i].g) / 100;
      const g = r.m.items[r.i].g;
      if (diff > 0 && g >= MAX_ITEM_G) return -1;
      if (diff < 0 && g <= 10) return -1;
      const p = pd(r.f);
      if (pHigh || prot > proteinTarget * 1.05) return diff > 0 ? k * (1 - p) ** 2 : k * p; // mehr KH/Fett dazu bzw. Protein weg
      if (pLow || prot < proteinTarget * 0.95) return diff > 0 ? k * (0.2 + p) : k * (1 - p) ** 2;
      return k;
    };
    const best = list.reduce<{ r: Ref; s: number } | null>((acc, r) => {
      const sc = score(r);
      return sc > 0 && (!acc || sc > acc.s) ? { r, s: sc } : acc;
    }, null);
    if (!best) return;
    const g = best.r.m.items[best.r.i].g;
    setG(best.r, g + (diff / best.r.f.kcal) * 100);
  }
}

export interface ShoppingItem {
  foodId: string;
  name: string;
  category: string;
  /** Menge in g bzw. ml (siehe unit) */
  g: number;
  unit: 'g' | 'ml';
}

export function shoppingList(days: PlannedDay[], foods: Map<string, Food>): ShoppingItem[] {
  const sum = new Map<string, number>();
  for (const d of days) for (const m of d.meals) for (const it of m.items) sum.set(it.foodId, (sum.get(it.foodId) ?? 0) + it.g);
  return [...sum.entries()]
    .map(([foodId, g]) => {
      const f = foods.get(foodId)!;
      return { foodId, name: f?.name ?? foodId, category: f?.category ?? 'snacks', g: Math.ceil(g / 10) * 10, unit: f?.unit === 'ml' ? ('ml' as const) : ('g' as const) };
    })
    .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
}
