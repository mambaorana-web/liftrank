import type { Equipment, Exercise, Profile, Template } from './types';
import { HAMMER_EQUIPMENT, HAMMER_EXERCISES } from './hammer';

/**
 * Seed-Daten „Mein Gym“ – siehe CLAUDE.md Abschnitt 9.
 * Feste IDs, damit Seed-Updates per Migration gezielt angewendet werden können.
 */
const T0 = Date.UTC(2026, 11, 2);
const base = { createdAt: T0, updatedAt: T0, deletedAt: null };

export const SEED_EQUIPMENT: Equipment[] = [
  {
    ...base,
    id: 'eq-smith',
    name: 'Multipresse',
    brand: 'Hammer Strength',
    model: 'Smith Machine',
    notes: 'Laut Life-Fitness-Datenblatt 30 lb (13,6 kg) Startwiderstand, Stange läuft im 7°-Winkel.',
    barWeightKg: 13.6,
    barPath: 'schraeg',
    confirmed: false,
  },
  {
    ...base,
    id: 'eq-chest',
    name: 'Brustpresse flach',
    brand: 'Hammer Strength',
    model: 'Plate-Loaded Iso-Lateral (Horizontal) Bench Press',
    modelOptions: ['Plate-Loaded Iso-Lateral (Horizontal) Bench Press', 'Select Chest Press (Steckgewicht)'],
    confirmed: false,
  },
  {
    ...base,
    id: 'eq-fly',
    name: 'Butterfly-Maschine',
    brand: 'Hammer Strength',
    model: 'Select Pectoral Fly',
    maxStackKg: 145,
    confirmed: false,
  },
  {
    ...base,
    id: 'eq-row',
    name: 'Ruderstation (Kabel)',
    brand: 'Hammer Strength',
    model: 'Sitzende Ruderstation, Steckgewicht',
    maxStackKg: 145,
    maxStackOptions: [135, 145],
    confirmed: false,
  },
  {
    ...base,
    id: 'eq-lat',
    name: 'Latzug',
    brand: 'Hammer Strength',
    model: 'Select Lat Pulldown',
    maxStackKg: 145,
    confirmed: false,
  },
  {
    ...base,
    id: 'eq-cable',
    name: 'Kabelturm',
    brand: 'Hammer Strength',
    model: 'Kabelturm / Kabelzug',
    notes: 'Übersetzung steht meist auf einem Aufkleber am Gerät (1:1, 2:1 oder 4:1).',
    cableRatio: null,
    confirmed: false,
  },
  {
    ...base,
    id: 'eq-preacher',
    name: 'Preacher-Curl-Maschine',
    brand: 'Hammer Strength',
    model: 'Plate-Loaded Seated Biceps',
    notes: 'Preacher-Position, drehbare Griffe. Hebel/Grundgewicht unbekannt → Kalibrierung möglich.',
    confirmed: false,
  },
];

type ExSeed = Omit<Exercise, 'createdAt' | 'updatedAt' | 'deletedAt' | 'calibrationFactor' | 'unilateral' | 'section'> &
  Partial<Pick<Exercise, 'calibrationFactor' | 'unilateral' | 'section'>>;

const ex = (e: ExSeed): Exercise => ({ ...base, calibrationFactor: 1, unilateral: false, section: 'mein-gym', ...e });

export const SEED_EXERCISES: Exercise[] = [
  ex({
    id: 'ex-smith-incline',
    order: 1,
    name: 'Schrägbankdrücken an der Multipresse',
    category: 'smith',
    equipmentId: 'eq-smith',
    loadType: 'smithPlates',
    muscles: { brust: 1, schultern: 0.3, trizeps: 0.3 },
    standardsKey: 'smith_machine_incline_bench_press',
    baseConfidence: 'mittel',
    inclineDeg: 40,
    inputHint: 'Scheiben gesamt (beide Seiten). Die Stange (13,6 kg) rechnet die App dazu.',
    howTo: 'Schrägbank auf ca. 40° unter die Multipresse, Stange auf Höhe der oberen Brust absenken.',
    step: 2.5,
  }),
  ex({
    id: 'ex-chest-press',
    order: 2,
    name: 'Brustpresse flach',
    category: 'plateMachine',
    equipmentId: 'eq-chest',
    loadType: 'platesTotal',
    muscles: { brust: 1, trizeps: 0.3, schultern: 0.3 },
    standardsKey: 'chest_press',
    baseConfidence: 'mittel',
    inputHint: 'Scheiben beider Seiten zusammen. Einarmige Sätze markieren – sie zählen nicht fürs Ranking.',
    step: 2.5,
  }),
  ex({
    id: 'ex-fly',
    order: 3,
    name: 'Butterfly',
    category: 'stackMachine',
    equipmentId: 'eq-fly',
    loadType: 'stack',
    muscles: { brust: 1, schultern: 0.3 },
    standardsKey: 'machine_chest_fly',
    baseConfidence: 'mittel',
    inputHint: 'Zahl am Gewichtsblock.',
    step: 5,
  }),
  ex({
    id: 'ex-row',
    order: 4,
    name: 'Rudern am Kabel (sitzend)',
    category: 'cable',
    equipmentId: 'eq-row',
    loadType: 'stack',
    muscles: { ruecken: 1, bizeps: 0.3, schultern: 0.3, unterarme: 0.3 },
    standardsKey: 'seated_cable_row',
    baseConfidence: 'hoch',
    inputHint: 'Zahl am Gewichtsblock.',
    step: 5,
  }),
  ex({
    id: 'ex-lat',
    order: 5,
    name: 'Latzug',
    category: 'stackMachine',
    equipmentId: 'eq-lat',
    loadType: 'stack',
    muscles: { ruecken: 1, bizeps: 0.3, unterarme: 0.3 },
    standardsKey: 'lat_pulldown',
    baseConfidence: 'hoch',
    inputHint: 'Zahl am Gewichtsblock.',
    step: 5,
  }),
  ex({
    id: 'ex-pushdown',
    order: 6,
    name: 'Trizeps-Pushdown (V-Griff)',
    category: 'cable',
    equipmentId: 'eq-cable',
    loadType: 'cableStack',
    muscles: { trizeps: 1 },
    standardsKey: 'tricep_pushdown',
    baseConfidence: 'hoch',
    attachment: 'V-Griff',
    inputHint: 'Zahl am Gewichtsblock des Kabelturms.',
    howTo: 'Rolle oben, V-Griff, Ellbogen am Körper, nach unten strecken.',
    step: 2.5,
  }),
  ex({
    id: 'ex-overhead',
    order: 7,
    name: 'Überkopf-Trizepsstrecken am Kabel',
    category: 'cable',
    equipmentId: 'eq-cable',
    loadType: 'cableStack',
    muscles: { trizeps: 1 },
    standardsKey: 'cable_overhead_tricep_extension',
    baseConfidence: 'hoch',
    attachment: 'V-Griff',
    inputHint: 'Zahl am Gewichtsblock des Kabelturms.',
    howTo: 'Bank mit dem Rücken zum Kabelturm, Rolle tief bis mittel, V-Griff hinter dem Kopf, Ellbogen zeigen nach oben, Arme nach vorne-oben strecken.',
    step: 2.5,
  }),
  ex({
    id: 'ex-cable-curl',
    order: 8,
    name: 'Bizeps-Curls am Kabel (gerade Stange)',
    category: 'cable',
    equipmentId: 'eq-cable',
    loadType: 'cableStack',
    muscles: { bizeps: 1, unterarme: 0.3 },
    standardsKey: 'cable_bicep_curl',
    baseConfidence: 'hoch',
    attachment: 'Gerade Stange',
    inputHint: 'Zahl am Gewichtsblock des Kabelturms.',
    howTo: 'Rolle ganz unten, gerade Stange beidarmig greifen, nach oben curlen.',
    step: 2.5,
  }),
  ex({
    id: 'ex-db-preacher',
    order: 9,
    name: 'Einarmige Preacher-Curls (Kurzhantel)',
    category: 'dumbbell',
    loadType: 'dumbbellSingle',
    muscles: { bizeps: 1, unterarme: 0.3 },
    standardsKey: 'one_arm_dumbbell_preacher_curl',
    baseConfidence: 'hoch',
    unilateral: true,
    inputHint: 'Gewicht einer Hantel.',
    step: 1,
  }),
  ex({
    id: 'ex-preacher-machine',
    order: 10,
    name: 'Preacher-Curl-Maschine (beidarmig)',
    category: 'plateMachine',
    equipmentId: 'eq-preacher',
    loadType: 'platesTotal',
    muscles: { bizeps: 1, unterarme: 0.3 },
    standardsKey: 'machine_bicep_curl',
    baseConfidence: 'niedrig',
    inputHint: 'Aufgelegte Scheiben gesamt.',
    step: 2.5,
  }),
  ex({
    id: 'ex-hammer',
    order: 11,
    name: 'Hammer Curls (Kurzhantel)',
    category: 'dumbbell',
    loadType: 'dumbbellSingle',
    muscles: { unterarme: 1, bizeps: 0.6 },
    standardsKey: 'hammer_curl',
    baseConfidence: 'hoch',
    inputHint: 'Gewicht einer Hantel.',
    step: 1,
  }),
  // ---- Weitere Übungen ----
  ex({ id: 'ex-bench', order: 101, section: 'weitere', name: 'Bankdrücken (Langhantel)', category: 'barbell', loadType: 'total', muscles: { brust: 1, trizeps: 0.3, schultern: 0.3 }, standardsKey: 'bench_press', baseConfidence: 'hoch', inputHint: 'Gesamtgewicht inkl. Stange (meist 20 kg).', step: 2.5 }),
  ex({ id: 'ex-incline-bb', order: 102, section: 'weitere', name: 'Schrägbankdrücken (Langhantel)', category: 'barbell', loadType: 'total', muscles: { brust: 1, schultern: 0.3, trizeps: 0.3 }, standardsKey: 'incline_bench_press', baseConfidence: 'hoch', inputHint: 'Gesamtgewicht inkl. Stange.', step: 2.5 }),
  ex({ id: 'ex-shoulder-press', order: 103, section: 'weitere', name: 'Schulterdrücken (Maschine)', category: 'stackMachine', loadType: 'stack', muscles: { schultern: 1, trizeps: 0.3 }, baseConfidence: 'mittel', inputHint: 'Zahl am Gewichtsblock.', step: 5 }),
  ex({ id: 'ex-lateral', order: 104, section: 'weitere', name: 'Seitheben (Kurzhantel)', category: 'dumbbell', loadType: 'dumbbellSingle', muscles: { schultern: 1 }, baseConfidence: 'hoch', inputHint: 'Gewicht einer Hantel.', step: 1 }),
  ex({ id: 'ex-pullup', order: 105, section: 'weitere', name: 'Klimmzüge', category: 'bodyweight', loadType: 'bodyweightPlus', muscles: { ruecken: 1, bizeps: 0.3 }, baseConfidence: 'hoch', inputHint: 'Zusatzgewicht (0 = nur Körpergewicht).', step: 2.5 }),
  ex({ id: 'ex-dips', order: 106, section: 'weitere', name: 'Dips', category: 'bodyweight', loadType: 'bodyweightPlus', muscles: { trizeps: 1, brust: 0.3 }, baseConfidence: 'hoch', inputHint: 'Zusatzgewicht (0 = nur Körpergewicht).', step: 2.5 }),
  ex({ id: 'ex-squat', order: 107, section: 'weitere', name: 'Kniebeuge (Langhantel)', category: 'barbell', loadType: 'total', muscles: { beine: 1, core: 0.3 }, baseConfidence: 'hoch', inputHint: 'Gesamtgewicht inkl. Stange.', step: 2.5 }),
  ex({ id: 'ex-deadlift', order: 108, section: 'weitere', name: 'Kreuzheben', category: 'barbell', loadType: 'total', muscles: { beine: 1, ruecken: 0.3, unterarme: 0.3 }, baseConfidence: 'hoch', inputHint: 'Gesamtgewicht inkl. Stange.', step: 2.5 }),
  ex({ id: 'ex-legpress', order: 109, section: 'weitere', name: 'Beinpresse', category: 'plateMachine', loadType: 'platesTotal', muscles: { beine: 1 }, baseConfidence: 'mittel', inputHint: 'Aufgelegte Scheiben gesamt.', step: 5 }),
  ex({ id: 'ex-legext', order: 110, section: 'weitere', name: 'Beinstrecker', category: 'stackMachine', loadType: 'stack', muscles: { beine: 1 }, baseConfidence: 'mittel', inputHint: 'Zahl am Gewichtsblock.', step: 5 }),
  ex({ id: 'ex-legcurl', order: 111, section: 'weitere', name: 'Beinbeuger (sitzend)', category: 'stackMachine', loadType: 'stack', muscles: { beine: 1 }, baseConfidence: 'mittel', inputHint: 'Zahl am Gewichtsblock.', step: 5 }),
  ex({ id: 'ex-calf', order: 112, section: 'weitere', name: 'Wadenheben', category: 'stackMachine', loadType: 'stack', muscles: { beine: 1 }, baseConfidence: 'mittel', inputHint: 'Zahl am Gewichtsblock.', step: 5 }),
  ex({ id: 'ex-crunch', order: 113, section: 'weitere', name: 'Crunch-Maschine', category: 'stackMachine', loadType: 'stack', muscles: { core: 1 }, baseConfidence: 'mittel', inputHint: 'Zahl am Gewichtsblock.', step: 5 }),
];

/**
 * Eigene 2000-Elo-Ziele des Nutzers (Eingabe-Gewicht × 10 Wiederholungen = 2000 Elo), Stand 2026-12-02.
 * Bei Kurzhanteln: Gewicht einer Hantel. Bei Klimmzügen/Dips: Zusatzgewicht. Multipresse: Scheiben (ohne Stange).
 * Trizeps-Ziele (50 kg = voller Block am Kabelturm) wurden ergänzt, weil der Nutzer dafür keine Werte genannt hat.
 * Beine und Core: absichtlich kein Ziel (bleibt beim Perzentil-System).
 */
export const ELO_CAPS: Record<string, number> = {
  'ex-smith-incline': 200,
  'ex-chest-press': 200,
  'ex-fly': 145,
  'ex-row': 145,
  'ex-lat': 145,
  'ex-pushdown': 50,
  'ex-overhead': 50,
  'ex-cable-curl': 50,
  'ex-db-preacher': 50,
  'ex-preacher-machine': 100,
  'ex-hammer': 60,
  'ex-bench': 200,
  'ex-incline-bb': 200,
  'ex-shoulder-press': 200,
  'ex-lateral': 40,
  'ex-pullup': 50,
  'ex-dips': 200,
  'ex-deadlift': 250,
};
for (const e of SEED_EXERCISES) if (ELO_CAPS[e.id] != null) e.eloCapWeight = ELO_CAPS[e.id];

SEED_EQUIPMENT.push(...HAMMER_EQUIPMENT);
SEED_EXERCISES.push(...HAMMER_EXERCISES);

export const SEED_TEMPLATES: Template[] = [
  {
    ...base,
    id: 'tpl-oberkoerper',
    name: 'Oberkörper',
    items: SEED_EXERCISES.filter((e) => e.section === 'mein-gym').map((e) => ({
      exerciseId: e.id,
      sets: 3,
      warmups: e.order <= 2 ? 2 : e.order <= 5 ? 1 : 0,
    })),
  },
];

export function defaultProfile(): Profile {
  const now = Date.now();
  const d = new Date();
  const birth = `${d.getFullYear() - 17}-01-01`;
  return {
    id: 'profile',
    createdAt: now,
    updatedAt: now,
    sex: 'm',
    birthDate: birth,
    comparisonMode: 'age',
    ageGroup: 17,
    restSeconds: 120,
    streakTarget: 2,
    onboarded: false,
    lastBackupAt: null,
    celebrateRankUps: true,
  };
}
