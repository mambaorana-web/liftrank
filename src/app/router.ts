import { useSyncExternalStore } from 'react';

export type Tab = 'training' | 'ernaehrung' | 'ranking' | 'verlauf' | 'profil' | 'uebungen';
/** Tab-Leiste. „Übungen“ ist weiterhin eine Route, wird aber aus Training und Profil geöffnet. */
export const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'training', label: 'Training', icon: 'dumbbell' },
  { id: 'ernaehrung', label: 'Ernährung', icon: 'food' },
  { id: 'ranking', label: 'Ranking', icon: 'trophy' },
  { id: 'verlauf', label: 'Verlauf', icon: 'clock' },
  { id: 'profil', label: 'Profil', icon: 'user' },
];
const ROUTES: Tab[] = ['training', 'ernaehrung', 'ranking', 'verlauf', 'profil', 'uebungen'];

function current(): Tab {
  const h = location.hash.replace(/^#\/?/, '') as Tab;
  return ROUTES.includes(h) ? h : 'training';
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
