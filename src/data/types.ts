import type { SocialProfile } from '../social/types';

export type MuscleGroup = 'brust' | 'ruecken' | 'schultern' | 'bizeps' | 'trizeps' | 'unterarme' | 'beine' | 'core';

export const MUSCLE_GROUPS: { id: MuscleGroup; label: string; overallWeight: number }[] = [
  { id: 'brust', label: 'Brust', overallWeight: 1 },
  { id: 'ruecken', label: 'Rücken', overallWeight: 1 },
  { id: 'schultern', label: 'Schultern', overallWeight: 1 },
  { id: 'bizeps', label: 'Bizeps', overallWeight: 1 },
  { id: 'trizeps', label: 'Trizeps', overallWeight: 1 },
  { id: 'unterarme', label: 'Unterarme', overallWeight: 0.5 },
  { id: 'beine', label: 'Beine', overallWeight: 1 },
  { id: 'core', label: 'Core', overallWeight: 0.5 },
];

export type LoadType =
  | 'smithPlates'
  | 'platesTotal'
  | 'stack'
  | 'cableStack'
  | 'dumbbellSingle'
  | 'total'
  | 'bodyweightPlus'
  | 'assisted';

export type Category = 'smith' | 'plateMachine' | 'stackMachine' | 'cable' | 'dumbbell' | 'barbell' | 'bodyweight' | 'assisted';
export type Confidence = 'hoch' | 'mittel' | 'niedrig';
export type SetType = 'warmup' | 'work' | 'drop' | 'failure';
export type ComparisonMode = 'age' | 'all';

export interface Entity {
  id: string;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number | null;
}

export interface Equipment extends Entity {
  name: string;
  brand: string;
  model?: string;
  modelOptions?: string[];
  notes?: string;
  barWeightKg?: number;
  barPath?: 'schraeg' | 'senkrecht';
  maxStackKg?: number;
  maxStackOptions?: number[];
  /** Seilzug-Übersetzung: 1, 2, 4 … oder null = unbekannt */
  cableRatio?: number | null;
  confirmed: boolean;
}

export interface Exercise extends Entity {
  name: string;
  category: Category;
  equipmentId?: string;
  loadType: LoadType;
  /** Gewichtung je Muskelgruppe: 1.0 = primär, 0.3 = sekundär */
  muscles: Partial<Record<MuscleGroup, number>>;
  standardsKey?: string;
  /** Eigenes Ziel: dieses Eingabe-Gewicht × 10 Wdh. = 2000 Elo (null = Skala nur nach Perzentil) */
  eloCapWeight?: number | null;
  baseConfidence: Confidence;
  calibrationFactor: number;
  inclineDeg?: number;
  unilateral: boolean;
  attachment?: string;
  /** Kurzer Hinweis zur Eingabe-Konvention */
  inputHint: string;
  howTo?: string;
  /** Schrittweite für +/− in kg */
  step: number;
  section: 'mein-gym' | 'weitere' | 'hammer';
  order: number;
  archived?: boolean;
  custom?: boolean;
}

export interface WorkoutSet {
  id: string;
  type: SetType;
  weight: number | null;
  reps: number | null;
  rir?: number | null;
  done: boolean;
  doneAt?: number;
  /** Einarmig an einem beidarmigen Gerät → wird geloggt, aber nicht gerankt */
  singleArm?: boolean;
}

export interface WorkoutExercise {
  id: string;
  exerciseId: string;
  sets: WorkoutSet[];
  note?: string;
}

export interface Workout extends Entity {
  name: string;
  /** Plan, aus dem das Training gestartet wurde */
  templateId?: string;
  startedAt: number;
  endedAt?: number | null;
  exercises: WorkoutExercise[];
  note?: string;
}

export interface Template extends Entity {
  name: string;
  lastUsedAt?: number | null;
  items: { exerciseId: string; sets: number; warmups: number }[];
}

export interface BodyweightEntry extends Entity {
  date: string; // YYYY-MM-DD
  kg: number;
}

export interface Profile extends Entity {
  name?: string;
  birthDate?: string; // YYYY-MM-DD
  sex: 'm';
  heightCm?: number;
  bodyweightKg?: number;
  comparisonMode: ComparisonMode;
  ageGroup: number;
  restSeconds: number;
  streakTarget: number;
  onboarded: boolean;
  lastBackupAt?: number | null;
  celebrateRankUps: boolean;
  /** Töne an/aus (Standard: an) */
  sound?: boolean;
  /** Mitteilung zum Pausenende (nur App, Standard: an) */
  restNotify?: boolean;
  /** „Gym-Musik“: Link zur eigenen YouTube-Music-Playlist (öffnet die YouTube-Music-App) */
  musicPlaylistUrl?: string;
  /** Playlist beim Trainingsstart automatisch öffnen */
  musicAutoOpen?: boolean;
  legsHintDismissed?: boolean;
  /** Profilbild: quadratisches JPEG (320 px) als data-URL – lokal, im Backup enthalten */
  avatar?: string;
  /** Profilkarte, Cosmetics und Freundescode (seit 2.8, siehe src/social/types.ts) */
  social?: SocialProfile;
}
