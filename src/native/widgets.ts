/** Daten für die Home-Bildschirm-Widgets der iOS-App (Rang, Serie, Schritte). */
import { rankCtx } from '../app/hooks';
import type { AppState } from '../app/store';
import { computeOverview } from '../ranking/engine';
import { tierFor } from '../ranking/tiers';

export interface WidgetSnapshot {
  hasRank: boolean;
  elo: number;
  tier: string;
  progress: number;
  streak: number;
  coins: number;
  steps: number;
  goal: number;
  /** Ablauf der App-Signatur (ms) – das Widget warnt ab 2 Tagen vorher */
  expires: number | null;
}

function localDate(now: Date): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function buildWidgetSnapshot(s: AppState, now = new Date()): WidgetSnapshot {
  const overall = computeOverview(rankCtx(s)).overall;
  const info = overall ? tierFor(overall.elo) : null;
  return {
    hasRank: !!overall,
    elo: overall?.elo ?? 0,
    tier: info?.label ?? 'Noch kein Rang',
    progress: info ? Math.round(info.progress * 100) / 100 : 0,
    streak: s.wallet.streak,
    coins: s.wallet.coins,
    steps: s.steps.days[localDate(now)]?.steps ?? 0,
    goal: s.steps.goal,
    expires: s.signatureExpires ?? null,
  };
}
