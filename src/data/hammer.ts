import type { Equipment, Exercise, MuscleGroup } from './types';
import data from './standards.generated.json';

/**
 * Hammer-Strength-Katalog (Life Fitness): Plate-Loaded, Select (Steckgewicht) und MTS (Motion Technology, Steckgewicht).
 * Geräte, die schon in „Mein Gym“ stehen (Iso-Lateral Horizontal Bench Press, Select Chest Press, Select Pectoral Fly,
 * Select Lat Pulldown, Plate-Loaded Seated Biceps, Multipresse), fehlen hier absichtlich.
 *
 * Elo-Ziele (Eingabe-Gewicht × 10 Wdh. = 2000) sind so skaliert, dass sie ungefähr so anspruchsvoll sind wie die eigenen Ziele
 * des Nutzers: Bei seinen Geräten liegt das Ziel-1RM bei ≈ 2,35 × Median (Steckgewicht: Butterfly, Rudern, Latzug) bzw.
 * ≈ 2,8 × Median (Scheiben: Brustpresse 3,14, Preacher-Maschine 2,42). Median = Strength Level, Männer, 75 kg.
 * Ziel-Gewicht für 10 Wdh. = Faktor × Median × 0,75 (10 Wdh. ≈ 75 % des 1RM), auf 5 kg (unter 50 kg auf 2,5 kg) gerundet.
 */
export const CAP_FACTOR = { plate: 2.8, stack: 2.35 } as const;
type Kind = keyof typeof CAP_FACTOR;

const STD = (data as { standards: Record<string, { groups: { men_all: { bw: number; ln: number[] }[] } }> }).standards;

export function medianAt75(key: string): number | null {
  const row = STD[key]?.groups.men_all.find((r) => r.bw === 75);
  return row ? Math.exp(row.ln[2]) : null;
}

export function scaledCap(median: number, kind: Kind): number {
  const w = CAP_FACTOR[kind] * median * 0.75;
  const step = w < 50 ? 2.5 : 5;
  return Math.round(w / step) * step;
}

const T0 = Date.UTC(2026, 11, 5);
const base = { createdAt: T0, updatedAt: T0, deletedAt: null };

interface Def {
  id: string;
  name: string;
  model: string;
  kind: Kind;
  muscles: Partial<Record<MuscleGroup, number>>;
  key?: string;
  /** Nur ohne Referenzdaten: angenommener Median (dokumentierte Schätzung) */
  estMedian?: number;
  unilateral?: boolean;
  hint?: string;
  howTo?: string;
}

const P = 'Plate-Loaded';
const S = 'Select';
const M = 'MTS';

const DEFS: Def[] = [
  // ---- Brust
  { id: 'il-bench', name: 'Iso-Lateral Bankdrücken', model: `${P} Iso-Lateral Bench Press`, kind: 'plate', key: 'chest_press', muscles: { brust: 1, trizeps: 0.3, schultern: 0.3 } },
  { id: 'il-incline', name: 'Iso-Lateral Schrägbankdrücken', model: `${P} Iso-Lateral Incline Press`, kind: 'plate', key: 'machine_incline_press', muscles: { brust: 1, schultern: 0.3, trizeps: 0.3 } },
  { id: 'il-super-incline', name: 'Iso-Lateral Super-Schrägdrücken', model: `${P} Iso-Lateral Super Incline Press`, kind: 'plate', key: 'machine_super_incline_press', muscles: { brust: 1, schultern: 0.6, trizeps: 0.3 } },
  { id: 'il-decline', name: 'Iso-Lateral Negativdrücken', model: `${P} Iso-Lateral Decline Chest Press`, kind: 'plate', key: 'machine_decline_press', muscles: { brust: 1, trizeps: 0.3 } },
  { id: 'il-wide-chest', name: 'Iso-Lateral Brustpresse breit', model: `${P} Iso-Lateral Wide Chest`, kind: 'plate', key: 'chest_press', muscles: { brust: 1, schultern: 0.3, trizeps: 0.3 } },
  { id: 'super-fly', name: 'Super Fly (Scheiben)', model: `${P} Super Fly`, kind: 'plate', key: 'machine_chest_fly', muscles: { brust: 1, schultern: 0.3 } },
  { id: 'mts-chest', name: 'MTS Brustpresse', model: `${M} Iso-Lateral Chest Press`, kind: 'stack', key: 'chest_press', muscles: { brust: 1, trizeps: 0.3, schultern: 0.3 } },
  { id: 'mts-incline', name: 'MTS Schrägbankdrücken', model: `${M} Iso-Lateral Incline Press`, kind: 'stack', key: 'machine_incline_press', muscles: { brust: 1, schultern: 0.3, trizeps: 0.3 } },
  { id: 'mts-decline', name: 'MTS Negativdrücken', model: `${M} Iso-Lateral Decline Press`, kind: 'stack', key: 'machine_decline_press', muscles: { brust: 1, trizeps: 0.3 } },
  // ---- Rücken
  { id: 'il-front-pulldown', name: 'Iso-Lateral Latzug vorne', model: `${P} Iso-Lateral Front Lat Pulldown`, kind: 'plate', key: 'lat_pulldown', muscles: { ruecken: 1, bizeps: 0.3, unterarme: 0.3 } },
  { id: 'il-wide-pulldown', name: 'Iso-Lateral Latzug breit', model: `${P} Iso-Lateral Wide Pulldown`, kind: 'plate', key: 'lat_pulldown', muscles: { ruecken: 1, bizeps: 0.3 } },
  { id: 'il-high-row', name: 'Iso-Lateral High Row', model: `${P} Iso-Lateral High Row`, kind: 'plate', key: 'machine_row', muscles: { ruecken: 1, bizeps: 0.3, schultern: 0.3 } },
  { id: 'il-row', name: 'Iso-Lateral Rudern', model: `${P} Iso-Lateral Row`, kind: 'plate', key: 'machine_row', muscles: { ruecken: 1, bizeps: 0.3, schultern: 0.3 } },
  { id: 'il-low-row', name: 'Iso-Lateral Low Row', model: `${P} Iso-Lateral Low Row`, kind: 'plate', key: 'machine_row', muscles: { ruecken: 1, bizeps: 0.3, unterarme: 0.3 } },
  { id: 'il-dy-row', name: 'Iso-Lateral D.Y. Row', model: `${P} Iso-Lateral D.Y. Row`, kind: 'plate', key: 'machine_row', muscles: { ruecken: 1, bizeps: 0.3 } },
  { id: 'tbar-row', name: 'T-Bar-Rudern (Maschine)', model: `${P} T-Bar Row`, kind: 'plate', key: 't_bar_row', muscles: { ruecken: 1, bizeps: 0.3, unterarme: 0.3 } },
  { id: 'pullover', name: 'Pullover-Maschine', model: `${P} Pullover`, kind: 'plate', estMedian: 65, muscles: { ruecken: 1, brust: 0.3, trizeps: 0.3 }, hint: 'Aufgelegte Scheiben gesamt.' },
  { id: 'shrug', name: 'Shrugs (Maschine)', model: `${P} Seated/Standing Shrug`, kind: 'plate', key: 'barbell_shrug', muscles: { ruecken: 1, unterarme: 0.3 } },
  { id: 'sel-fixed-pulldown', name: 'Select Latzug (fest)', model: `${S} Fixed Pulldown`, kind: 'stack', key: 'lat_pulldown', muscles: { ruecken: 1, bizeps: 0.3, unterarme: 0.3 } },
  { id: 'sel-row', name: 'Select Rudern sitzend', model: `${S} Seated Row`, kind: 'stack', key: 'machine_row', muscles: { ruecken: 1, bizeps: 0.3, schultern: 0.3 } },
  { id: 'mts-front-pulldown', name: 'MTS Latzug vorne', model: `${M} Iso-Lateral Front Pulldown`, kind: 'stack', key: 'lat_pulldown', muscles: { ruecken: 1, bizeps: 0.3 } },
  { id: 'mts-row', name: 'MTS Rudern', model: `${M} Iso-Lateral Row`, kind: 'stack', key: 'machine_row', muscles: { ruecken: 1, bizeps: 0.3, schultern: 0.3 } },
  { id: 'mts-high-row', name: 'MTS High Row', model: `${M} Iso-Lateral High Row`, kind: 'stack', key: 'machine_row', muscles: { ruecken: 1, bizeps: 0.3 } },
  { id: 'sel-back-ext', name: 'Select Rückenstrecker', model: `${S} Back Extension`, kind: 'stack', key: 'machine_back_extension', muscles: { ruecken: 1, beine: 0.3, core: 0.3 } },
  // ---- Schultern
  { id: 'il-shoulder', name: 'Iso-Lateral Schulterdrücken', model: `${P} Iso-Lateral Shoulder Press`, kind: 'plate', key: 'machine_shoulder_press', muscles: { schultern: 1, trizeps: 0.3 } },
  { id: 'pl-lateral', name: 'Seitheben-Maschine (Scheiben)', model: `${P} Lateral Raise`, kind: 'plate', key: 'machine_lateral_raise', muscles: { schultern: 1 } },
  { id: 'sel-shoulder', name: 'Select Schulterdrücken', model: `${S} Shoulder Press`, kind: 'stack', key: 'machine_shoulder_press', muscles: { schultern: 1, trizeps: 0.3 } },
  { id: 'sel-lateral', name: 'Select Seitheben', model: `${S} Lateral Raise`, kind: 'stack', key: 'machine_lateral_raise', muscles: { schultern: 1 } },
  { id: 'sel-rear-delt', name: 'Reverse Butterfly (hintere Schulter)', model: `${S} Pectoral Fly/Rear Deltoid`, kind: 'stack', key: 'machine_reverse_fly', muscles: { schultern: 1, ruecken: 0.3 } },
  { id: 'mts-shoulder', name: 'MTS Schulterdrücken', model: `${M} Iso-Lateral Shoulder Press`, kind: 'stack', key: 'machine_shoulder_press', muscles: { schultern: 1, trizeps: 0.3 } },
  // ---- Arme
  { id: 'seated-dip', name: 'Dip-Maschine sitzend', model: `${P} Seated Dip`, kind: 'plate', key: 'seated_dip_machine', muscles: { trizeps: 1, brust: 0.3, schultern: 0.3 } },
  { id: 'sel-biceps', name: 'Select Bizeps-Curl', model: `${S} Biceps Curl`, kind: 'stack', key: 'machine_bicep_curl', muscles: { bizeps: 1, unterarme: 0.3 } },
  { id: 'sel-triceps', name: 'Select Trizepsstrecken', model: `${S} Triceps Extension`, kind: 'stack', key: 'machine_tricep_extension', muscles: { trizeps: 1 } },
  { id: 'mts-biceps', name: 'MTS Bizeps-Curl', model: `${M} Iso-Lateral Biceps Curl`, kind: 'stack', key: 'machine_bicep_curl', muscles: { bizeps: 1, unterarme: 0.3 } },
  { id: 'mts-triceps', name: 'MTS Trizepsstrecken', model: `${M} Iso-Lateral Triceps Extension`, kind: 'stack', key: 'machine_tricep_extension', muscles: { trizeps: 1 } },
  // ---- Beine
  { id: 'linear-leg-press', name: 'Beinpresse 45° (Linear)', model: `${P} Linear Leg Press`, kind: 'plate', key: 'sled_leg_press', muscles: { beine: 1 } },
  { id: 'hack-squat', name: 'Hackenschmidt-Kniebeuge', model: `${P} Hack Squat`, kind: 'plate', key: 'hack_squat', muscles: { beine: 1 } },
  { id: 'v-squat', name: 'V-Squat', model: `${P} V-Squat`, kind: 'plate', key: 'hack_squat', muscles: { beine: 1, core: 0.3 } },
  { id: 'pendulum', name: 'Pendel-Kniebeuge', model: `${P} Pendulum-X Squat`, kind: 'plate', key: 'hack_squat', muscles: { beine: 1 } },
  { id: 'super-squat', name: 'Super Squat Press', model: `${P} Super Squat Press`, kind: 'plate', key: 'hack_squat', muscles: { beine: 1 } },
  { id: 'belt-squat', name: 'Belt Squat', model: `${P} Belt Squat`, kind: 'plate', key: 'belt_squat', muscles: { beine: 1 } },
  { id: 'glute-drive', name: 'Glute Drive (Hip Thrust)', model: `${P} Glute Drive`, kind: 'plate', key: 'hip_thrust', muscles: { beine: 1, core: 0.3 } },
  { id: 'il-leg-ext', name: 'Iso-Lateral Beinstrecker', model: `${P} Iso-Lateral Leg Extension`, kind: 'plate', key: 'leg_extension', muscles: { beine: 1 } },
  { id: 'il-leg-curl', name: 'Iso-Lateral Beinbeuger liegend', model: `${P} Iso-Lateral Leg Curl`, kind: 'plate', key: 'lying_leg_curl', muscles: { beine: 1 } },
  { id: 'il-kneeling-curl', name: 'Beinbeuger kniend (einbeinig)', model: `${P} Iso-Lateral Kneeling Leg Curl`, kind: 'plate', estMedian: 63 / 2, unilateral: true, muscles: { beine: 1 }, hint: 'Scheiben für ein Bein.' },
  { id: 'pl-seated-calf', name: 'Wadenheben sitzend (Scheiben)', model: `${P} Seated Calf Raise`, kind: 'plate', key: 'seated_calf_raise', muscles: { beine: 1 } },
  { id: 'sel-leg-press', name: 'Select Beinpresse sitzend', model: `${S} Seated Leg Press`, kind: 'stack', key: 'horizontal_leg_press', muscles: { beine: 1 } },
  { id: 'sel-leg-ext', name: 'Select Beinstrecker', model: `${S} Leg Extension`, kind: 'stack', key: 'leg_extension', muscles: { beine: 1 } },
  { id: 'sel-leg-curl', name: 'Select Beinbeuger liegend', model: `${S} Leg Curl`, kind: 'stack', key: 'lying_leg_curl', muscles: { beine: 1 } },
  { id: 'sel-seated-leg-curl', name: 'Select Beinbeuger sitzend', model: `${S} Seated Leg Curl`, kind: 'stack', key: 'seated_leg_curl', muscles: { beine: 1 } },
  { id: 'sel-abduction', name: 'Select Abduktoren', model: `${S} Hip Abduction`, kind: 'stack', key: 'hip_abduction', muscles: { beine: 1 } },
  { id: 'sel-adduction', name: 'Select Adduktoren', model: `${S} Hip Adduction`, kind: 'stack', key: 'hip_adduction', muscles: { beine: 1 } },
  { id: 'sel-standing-calf', name: 'Select Wadenheben stehend', model: `${S} Standing Calf`, kind: 'stack', key: 'machine_calf_raise', muscles: { beine: 1 } },
  { id: 'sel-horizontal-calf', name: 'Select Wadenpresse', model: `${S} Horizontal Calf`, kind: 'stack', key: 'machine_calf_raise', muscles: { beine: 1 } },
  { id: 'mts-leg-ext', name: 'MTS Beinstrecker', model: `${M} Leg Extension`, kind: 'stack', key: 'leg_extension', muscles: { beine: 1 } },
  // ---- Core (keine Referenzdaten → ohne Rang, nur Logging, wie die bisherige Crunch-Maschine)
  { id: 'pl-crunch', name: 'Bauch-/Seitencrunch (Scheiben)', model: `${P} Abdominal/Oblique Crunch`, kind: 'plate', muscles: { core: 1 } },
  { id: 'sel-crunch', name: 'Select Bauchcrunch', model: `${S} Abdominal Crunch`, kind: 'stack', muscles: { core: 1 } },
];

export interface HammerCapInfo {
  id: string;
  median: number | null;
  cap: number | null;
  kind: Kind;
}

export const HAMMER_EQUIPMENT: Equipment[] = [];
export const HAMMER_EXERCISES: Exercise[] = [];
export const HAMMER_CAPS: HammerCapInfo[] = [];

DEFS.forEach((d, i) => {
  const eqId = `eq-hs-${d.id}`;
  const median = d.key ? medianAt75(d.key) : d.estMedian ?? null;
  if (d.key && median == null) throw new Error(`Hammer: Referenz ${d.key} fehlt`);
  const cap = median != null ? scaledCap(median, d.kind) : null;
  HAMMER_CAPS.push({ id: `hs-${d.id}`, median, cap, kind: d.kind });
  HAMMER_EQUIPMENT.push({ ...base, id: eqId, name: d.name, brand: 'Hammer Strength', model: d.model, confirmed: true });
  HAMMER_EXERCISES.push({
    ...base,
    id: `hs-${d.id}`,
    order: 201 + i,
    section: 'hammer',
    name: d.name,
    category: d.kind === 'plate' ? 'plateMachine' : 'stackMachine',
    equipmentId: eqId,
    loadType: d.kind === 'plate' ? 'platesTotal' : 'stack',
    muscles: d.muscles,
    standardsKey: d.key,
    eloCapWeight: cap,
    baseConfidence: d.key ? 'mittel' : 'niedrig',
    calibrationFactor: 1,
    unilateral: d.unilateral ?? false,
    inputHint: d.hint ?? (d.kind === 'plate' ? 'Scheiben beider Seiten zusammen.' : 'Zahl am Gewichtsblock.'),
    howTo: d.howTo,
    step: d.kind === 'plate' ? 2.5 : 5,
  });
});
