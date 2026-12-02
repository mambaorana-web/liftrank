import { useMemo } from 'react';
import type { ComparisonMode } from '../data/types';
import { computeOverview, type RankContext } from '../ranking/engine';
import { useAppState, type AppState } from './store';

export function rankCtx(s: AppState, mode?: ComparisonMode, asOf?: number, workouts = s.workouts): RankContext {
  return {
    exercises: s.exercises,
    equipment: s.equipment,
    workouts,
    bodyweights: s.bodyweights,
    profile: s.profile,
    mode: mode ?? s.profile.comparisonMode,
    asOf,
  };
}

export function useOverview(mode?: ComparisonMode) {
  const s = useAppState();
  const m = mode ?? s.profile.comparisonMode;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => computeOverview(rankCtx(s, m)), [s.workouts, s.exercises, s.equipment, s.bodyweights, s.profile.birthDate, s.profile.bodyweightKg, m]);
}
