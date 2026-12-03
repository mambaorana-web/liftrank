/**
 * Tages-Login-Belohnungen und Streak (siehe docs/prompts/2026-12-03-coins-und-shop.md §1).
 * Reine Logik ohne DOM – voll getestet in tests/rewards.test.ts.
 */
export const CYCLE = 50;
export const DAILY = 10;
export const MAX_FREEZES = 2;

export type RewardKind = 'daily' | 'weekly' | 'milestone' | 'year';
export interface Reward {
  day: number;
  amount: number;
  kind: RewardKind;
  label: string;
}

/** Wochenbonus nach Woche im Zyklus: 25, 30, 35, 40 (ab Woche 4 = „ein Monat“ gedeckelt). */
export function weeklyBonus(weekInCycle: number): number {
  return Math.min(25 + (weekInCycle - 1) * 5, 40);
}

export function rewardForDay(day: number): Reward {
  if (day <= 0) return { day, amount: 0, kind: 'daily', label: '' };
  if (day === 365) return { day, amount: 1000, kind: 'year', label: '365-Tage-Meilenstein' };
  if (day % CYCLE === 0) {
    const amount = day === CYCLE ? 100 : 250;
    return { day, amount, kind: 'milestone', label: `${day}-Tage-Meilenstein` };
  }
  const pos = day - Math.floor((day - 1) / CYCLE) * CYCLE; // 1 … 50
  if (pos % 7 === 0) return { day, amount: weeklyBonus(pos / 7), kind: 'weekly', label: `Woche ${pos / 7}` };
  return { day, amount: DAILY, kind: 'daily', label: `Tag ${day}` };
}

export function totalForDays(n: number): number {
  let s = 0;
  for (let d = 1; d <= n; d++) s += rewardForDay(d).amount;
  return s;
}

/** Nächster großer Meilenstein (50er-Schritte oder 365) ab Streak-Tag `day` (exklusiv). */
export function nextMilestone(day: number): Reward {
  for (let d = day + 1; ; d++) {
    const r = rewardForDay(d);
    if (r.kind === 'milestone' || r.kind === 'year') return r;
  }
}

/** Die 7 Tage der aktuellen Streak-Woche (1–7, 8–14, …) für die Wochenleiste. */
export function weekStrip(day: number): Reward[] {
  const start = Math.floor((Math.max(1, day) - 1) / 7) * 7 + 1;
  return Array.from({ length: 7 }, (_, i) => rewardForDay(start + i));
}

// ---------------------------------------------------------------- Datum & Abholen
export function dayNumber(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

export interface StreakState {
  streak: number;
  bestStreak: number;
  lastClaimDate: string | null;
  freezes: number;
}

export type ClaimStatus = 'available' | 'claimed' | 'clock-back';

export function claimStatus(s: StreakState, today: string): ClaimStatus {
  if (!s.lastClaimDate) return 'available';
  const diff = dayNumber(today) - dayNumber(s.lastClaimDate);
  if (diff === 0) return 'claimed';
  if (diff < 0) return 'clock-back';
  return 'available';
}

/** Was würde Abholen heute ergeben? (Streak-Tag, verbrauchte Schutz-Items, ob die Streak gerissen ist) */
export function previewClaim(s: StreakState, today: string): { day: number; freezesUsed: number; broken: boolean; reward: Reward } | null {
  if (claimStatus(s, today) !== 'available') return null;
  let day = 1;
  let freezesUsed = 0;
  let broken = false;
  if (s.lastClaimDate) {
    const missed = dayNumber(today) - dayNumber(s.lastClaimDate) - 1;
    if (missed <= 0) day = s.streak + 1;
    else if (missed <= s.freezes) {
      freezesUsed = missed;
      day = s.streak + 1;
    } else broken = s.streak > 0;
  }
  return { day, freezesUsed, broken, reward: rewardForDay(day) };
}

export function applyClaim(s: StreakState, today: string): { state: StreakState; reward: Reward; freezesUsed: number; broken: boolean } | null {
  const p = previewClaim(s, today);
  if (!p) return null;
  const streak = p.day;
  return {
    state: { streak, bestStreak: Math.max(s.bestStreak, streak), lastClaimDate: today, freezes: s.freezes - p.freezesUsed },
    reward: p.reward,
    freezesUsed: p.freezesUsed,
    broken: p.broken,
  };
}
