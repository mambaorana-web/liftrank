/**
 * Steuerung der Foto-Oberfläche („Mein Weg“): Welche Ansicht ist offen?
 * Ein einziger PhotosHost (in App.tsx) zeigt je nach Zustand Aufnahme, Galerie, Betrachter, Vergleich oder Zeitraffer.
 * So kann jeder Screen (Training, Zusammenfassung, Profil, Verlauf) mit einer Zeile etwas öffnen.
 */
import { useSyncExternalStore } from 'react';

export interface PhotoUi {
  capture: { workoutId?: string; pose?: string } | null;
  gallery: boolean;
  viewer: { id: string; ids: string[] } | null;
  compare: { a: string; b: string } | null;
  timelapse: { pose: string } | null;
  /** Galerie-Sperre gelöst (bis die Galerie schließt oder die App in den Hintergrund geht) */
  unlocked: boolean;
}

let ui: PhotoUi = { capture: null, gallery: false, viewer: null, compare: null, timelapse: null, unlocked: false };
const ls = new Set<() => void>();
function set(next: Partial<PhotoUi>) {
  ui = { ...ui, ...next };
  ls.forEach((l) => l());
}

export function usePhotoUi(): PhotoUi {
  return useSyncExternalStore(
    (l) => {
      ls.add(l);
      return () => ls.delete(l);
    },
    () => ui,
  );
}

export const openCapture = (o: { workoutId?: string; pose?: string } = {}) => set({ capture: o });
export const closeCapture = () => set({ capture: null });
export const openGallery = () => set({ gallery: true });
export const closeGallery = () => set({ gallery: false, viewer: null, compare: null, timelapse: null, unlocked: false });
export const setUnlocked = (v: boolean) => set({ unlocked: v });
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && ui.unlocked && set({ unlocked: false }));
/** Darf ein Foto gerade groß gezeigt werden? (Sperre aus oder entsperrt) */
export const mayShow = (u: PhotoUi, lock: boolean) => !lock || u.unlocked;
/** Öffnet den Betrachter – immer über die Galerie, damit deren Sperre greift */
export const openViewer = (id: string, ids: string[]) => set({ gallery: true, viewer: { id, ids: ids.includes(id) ? ids : [id] } });
export const closeViewer = () => set({ viewer: null });
export const openCompare = (a: string, b: string) => set({ gallery: true, compare: { a, b } });
export const closeCompare = () => set({ compare: null });
export const openTimelapse = (pose: string) => set({ gallery: true, timelapse: { pose } });
export const closeTimelapse = () => set({ timelapse: null });

/** Nur für Tests */
export function _photoUi() {
  return ui;
}
