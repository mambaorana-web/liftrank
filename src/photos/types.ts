/**
 * Fortschrittsfotos („Mein Weg“) – gemeinsame Typen (Auftrag: docs/prompts/2026-12-05-fortschrittsfotos.md).
 *
 * Aufteilung der Daten:
 *  - Metadaten (`ProgressPhoto`) liegen im Store `photos` und im App-Zustand (`AppState.photos`).
 *  - Bilddaten liegen getrennt im Store `photoblobs` ({ id, full, thumb }) und werden nur bei Bedarf geladen.
 */

export const DEFAULT_POSES = ['vorne', 'seite', 'ruecken', 'bizeps'] as const;
export const POSE_LABEL: Record<string, string> = { vorne: 'Vorne', seite: 'Seite', ruecken: 'Rücken', bizeps: 'Bizeps' };
export type PhotoPose = string;

export interface ProgressPhoto {
  id: string;
  /** lokales Datum JJJJ-MM-TT */
  date: string;
  takenAt: number;
  pose: PhotoPose;
  width: number;
  height: number;
  /** direkt nach diesem Training aufgenommen */
  workoutId?: string;
  /** Körpergewicht zum Zeitpunkt (aus dem Gewichts-Log), nur zur Anzeige */
  bodyweightKg?: number;
  /** max. 140 Zeichen */
  note?: string;
  favorite: boolean;
  /** aus der Mediathek gewählt (statt mit der Kamera aufgenommen) */
  fromLibrary?: boolean;
  createdAt: number;
  updatedAt: number;
  /** Soft-Delete: 30 Tage in „Zuletzt gelöscht“, danach endgültig */
  deletedAt?: number | null;
}

export interface PhotoBlobs {
  id: string;
  full: Blob;
  thumb: Blob;
}

export type PhotoReminder = 'aus' | 'training' | 'taeglich' | 'woechentlich';

export interface PhotoSettings {
  reminder: PhotoReminder;
  /** Uhrzeit für tägliche/wöchentliche Erinnerung, „HH:MM“ */
  time: string;
  /** 0 = Sonntag … 6 = Samstag (wöchentlich) */
  weekday: number;
  /** Galerie nur nach Face ID / Vorhang zeigen */
  lock: boolean;
  /** Bilder ins normale JSON-Backup aufnehmen (Standard aus) */
  includeInBackup: boolean;
  /** Datenschutz-Hinweis schon gezeigt */
  introSeen: boolean;
  customPoses: string[];
  lastPose?: PhotoPose;
  lastPhotoBackupAt?: number | null;
}

export const defaultPhotoSettings = (): PhotoSettings => ({
  reminder: 'training',
  time: '19:00',
  weekday: 0,
  lock: true,
  includeInBackup: false,
  introSeen: false,
  customPoses: [],
  lastPose: 'vorne',
  lastPhotoBackupAt: null,
});

/** Eingabe für addPhoto (store.ts) */
export interface NewPhotoInput {
  date: string;
  takenAt: number;
  pose: PhotoPose;
  full: Blob;
  thumb: Blob;
  width: number;
  height: number;
  workoutId?: string;
  note?: string;
  fromLibrary?: boolean;
}

/** Ergebnis von addPhoto: gebuchte Coins (0 oder 5) und ggf. erreichter Meilenstein */
export interface AddPhotoResult {
  photo: ProgressPhoto;
  coins: number;
  milestone: { days: number; coins: number } | null;
}
