import { useSyncExternalStore } from 'react';

export type Tab = 'training' | 'verlauf' | 'ranking' | 'uebungen' | 'profil';
export const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'training', label: 'Training', icon: 'dumbbell' },
  { id: 'verlauf', label: 'Verlauf', icon: 'clock' },
  { id: 'ranking', label: 'Ranking', icon: 'trophy' },
  { id: 'uebungen', label: 'Übungen', icon: 'list' },
  { id: 'profil', label: 'Profil', icon: 'user' },
];

function current(): Tab {
  const h = location.hash.replace(/^#\/?/, '') as Tab;
  return TABS.some((t) => t.id === h) ? h : 'training';
}

export function navigate(tab: Tab) {
  if (current() !== tab) location.hash = '/' + tab;
  window.scrollTo({ top: 0 });
}

export function useTab(): Tab {
  return useSyncExternalStore(
    (l) => {
      window.addEventListener('hashchange', l);
      return () => window.removeEventListener('hashchange', l);
    },
    current,
  );
}
