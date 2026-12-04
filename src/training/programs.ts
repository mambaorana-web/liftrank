/**
 * Fertige Programme aus dem Übungs-Pool (vor allem „Mein Gym“). Jeder Tag wird als normaler Trainingsplan angelegt.
 * Satzzahlen so gewählt, dass große Muskeln ~10–16 harte Sätze pro Woche bekommen (siehe coach.ts VOLUME_TARGET).
 */
export interface ProgramDay {
  name: string;
  items: { exerciseId: string; sets: number; warmups: number }[];
}
export interface Program {
  id: string;
  name: string;
  daysPerWeek: number;
  level: 'Einsteiger' | 'Fortgeschritten';
  desc: string;
  days: ProgramDay[];
}

const it = (exerciseId: string, sets = 3, warmups = 0) => ({ exerciseId, sets, warmups });

export const PROGRAMS: Program[] = [
  {
    id: 'gk3',
    name: 'Ganzkörper 3×',
    daysPerWeek: 3,
    level: 'Einsteiger',
    desc: 'Jeder Muskel dreimal pro Woche, wenige Übungen, schnelle Fortschritte. Ideal für die ersten 6–12 Monate.',
    days: [
      { name: 'Ganzkörper A', items: [it('ex-smith-incline', 3, 1), it('ex-row', 3, 1), it('ex-legpress', 3, 1), it('ex-pushdown', 2), it('ex-cable-curl', 2)] },
      { name: 'Ganzkörper B', items: [it('ex-chest-press', 3, 1), it('ex-lat', 3, 1), it('ex-legcurl', 3), it('ex-lateral', 3), it('ex-hammer', 2)] },
      { name: 'Ganzkörper C', items: [it('ex-bench', 3, 1), it('ex-row', 3), it('ex-legext', 3), it('ex-overhead', 2), it('ex-preacher-machine', 2)] },
    ],
  },
  {
    id: 'ou4',
    name: 'Oberkörper/Unterkörper',
    daysPerWeek: 4,
    level: 'Einsteiger',
    desc: 'Vier Tage, jeder Muskel zweimal pro Woche. Guter nächster Schritt nach Ganzkörper.',
    days: [
      { name: 'Oberkörper A', items: [it('ex-smith-incline', 3, 1), it('ex-row', 3, 1), it('ex-fly', 3), it('ex-lat', 3), it('ex-pushdown', 2), it('ex-cable-curl', 2)] },
      { name: 'Unterkörper A', items: [it('ex-legpress', 4, 1), it('ex-legcurl', 3), it('ex-legext', 3), it('ex-calf', 3), it('ex-crunch', 3)] },
      { name: 'Oberkörper B', items: [it('ex-chest-press', 3, 1), it('ex-lat', 3, 1), it('ex-lateral', 3), it('ex-row', 3), it('ex-overhead', 2), it('ex-db-preacher', 2)] },
      { name: 'Unterkörper B', items: [it('ex-squat', 3, 1), it('ex-legcurl', 3), it('ex-legext', 3), it('ex-calf', 3), it('ex-crunch', 3)] },
    ],
  },
  {
    id: 'ppl',
    name: 'Push · Pull · Beine',
    daysPerWeek: 3,
    level: 'Fortgeschritten',
    desc: 'Klassischer Split mit viel Volumen pro Einheit. 3 Tage pro Woche oder als 6-Tage-Rotation.',
    days: [
      { name: 'Push', items: [it('ex-smith-incline', 3, 1), it('ex-chest-press', 3), it('ex-fly', 3), it('ex-lateral', 3), it('ex-pushdown', 3), it('ex-overhead', 2)] },
      { name: 'Pull', items: [it('ex-lat', 3, 1), it('ex-row', 3, 1), it('ex-pullup', 2), it('ex-preacher-machine', 3), it('ex-cable-curl', 2), it('ex-hammer', 2)] },
      { name: 'Beine', items: [it('ex-legpress', 4, 1), it('ex-legcurl', 3), it('ex-legext', 3), it('ex-calf', 4), it('ex-crunch', 3)] },
    ],
  },
];
