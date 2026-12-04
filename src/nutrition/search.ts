import type { Food } from './types';

/** Normalisiert für die Suche: klein, Umlaute → ae/oe/ue, ß → ss, Akzente weg, nur Buchstaben/Ziffern. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Zusätzlich „ae“ → „a“ usw., damit „hahnchen“ und „haehnchen“ beide treffen. */
function loose(s: string): string {
  return s.replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');
}

export function levenshtein(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      cur.push(v);
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
    for (let j = 0; j <= b.length; j++) prev[j] = cur[j];
    cur = [];
  }
  return prev[b.length];
}

const COMPOSITE = new Set(['fast-food', 'fertiggerichte', 'saucen-gewuerze', 'backwaren', 'suesses', 'snacks']);

interface Indexed {
  food: Food;
  nameTokens: string[];
  /** Zusätze in Klammern bzw. nach dem ersten Komma („Chiapudding (mit Milch)“, „Ei, gekocht“) – zählen weniger */
  extraTokens: string[];
  aliasTokens: string[];
  full: string;
}

/** Bindestrich-Komposita zusammenziehen („Hähnchen-Dönerfleisch“ → ein Wort), damit das Grundwort hinten zählt. */
const joinHyphens = (s: string) => s.replace(/(\p{L})-(\p{L})/gu, '$1$2');
const toks = (s: string) => loose(normalize(joinHyphens(s))).split(' ').filter(Boolean);

export function buildIndex(foods: Food[]): Indexed[] {
  return foods.map((food) => {
    const cut = food.name.search(/[(,]/);
    const main = cut > 0 ? food.name.slice(0, cut) : food.name;
    const extra = cut > 0 ? food.name.slice(cut) : '';
    const nameTokens = toks(main + (food.brand ? ' ' + food.brand : ''));
    return { food, nameTokens, extraTokens: toks(extra), aliasTokens: toks((food.aliases ?? []).join(' ')), full: nameTokens.join(' ') };
  });
}

function tokenScore(q: string, tokens: string[]): number {
  let best = 0;
  for (const t of tokens) {
    if (t === q) return 100;
    // Deutsche Komposita: das Grundwort steht hinten („Vollmilch“ ist Milch, „Milchreis“ ist Reis)
    if (q.length >= 3 && t.endsWith(q)) best = Math.max(best, 80 - Math.min(12, (t.length - q.length) / 2));
    else if (t.startsWith(q)) best = Math.max(best, 62 - Math.min(20, t.length - q.length));
    else if (q.length >= 3 && t.includes(q)) best = Math.max(best, 40);
    else if (q.length >= 5) {
      const max = q.length >= 8 ? 2 : 1;
      const d = levenshtein(q, t.slice(0, Math.max(q.length, Math.min(t.length, q.length + 1))), max);
      if (d <= max) best = Math.max(best, 30 - d * 5);
    }
  }
  return best;
}

export function searchFoods(index: Indexed[], query: string, opts: { boost?: Set<string>; limit?: number; category?: string } = {}): Food[] {
  const q = loose(normalize(query));
  const limit = opts.limit ?? 40;
  const pool = opts.category ? index.filter((x) => x.food.category === opts.category) : index;
  if (!q) return pool.slice(0, limit).map((x) => x.food);
  const qTokens = q.split(' ').filter(Boolean);
  const scored: { f: Food; s: number }[] = [];
  for (const x of pool) {
    let total = 0;
    let ok = true;
    for (const qt of qTokens) {
      const s = Math.max(tokenScore(qt, x.nameTokens), tokenScore(qt, x.aliasTokens) * 0.9, tokenScore(qt, x.extraTokens) * 0.55);
      if (s === 0) {
        ok = false;
        break;
      }
      total += s;
    }
    if (!ok) continue;
    if (x.full.startsWith(q)) total += 12;
    if (x.nameTokens[0] === qTokens[0]) total += 15;
    // Grundlebensmittel vor Zubereitetem, wenn nach einem allgemeinen Begriff gesucht wird
    if (COMPOSITE.has(x.food.category)) total -= 35;
    total -= (x.nameTokens.length + x.extraTokens.length * 0.5) * 1.5; // kürzere, generische Namen bevorzugen
    if (opts.boost?.has(x.food.id)) total += 25;
    scored.push({ f: x.food, s: total });
  }
  return scored
    .sort((a, b) => b.s - a.s || a.f.name.length - b.f.name.length)
    .slice(0, limit)
    .map((x) => x.f);
}
