/**
 * Baut aus data/raw/strengthlevel.json die Laufzeit-Referenzdaten src/data/standards.generated.json.
 *  - validiert, dass Anker je Zeile streng monoton steigen und Körpergewichte aufsteigend sind
 *  - berechnet abgeleitete Übungen (Schrägbank an der Multipresse)
 *  - erzeugt die Vergleichsgruppen men_all und men_age17 (Altersfaktor)
 *  - speichert ln-Anker (für die exakte Interpolation) und μ/σ des Log-Normal-Fits (Dokumentation)
 * Aufruf: npm run standards
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { fitLogNormal } from '../src/ranking/stats.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const raw = JSON.parse(readFileSync(join(root, 'data/raw/strengthlevel.json'), 'utf8'));

type Row = [number, number, number, number, number, number];
interface Table { name: string; url: string; sample: string; rows: Row[] }
const tables: Record<string, Table> = raw.tables;

function validate(key: string, rows: Row[]) {
  let lastBw = -Infinity;
  for (const r of rows) {
    if (r.length !== 6) throw new Error(`${key}: Zeile hat ${r.length} Spalten`);
    if (r[0] <= lastBw) throw new Error(`${key}: Körpergewicht nicht aufsteigend bei ${r[0]}`);
    lastBw = r[0];
    for (let i = 2; i < 6; i++) if (!(r[i] > r[i - 1])) throw new Error(`${key}: Anker nicht monoton bei bw=${r[0]}`);
    if (!(r[1] > 0)) throw new Error(`${key}: Anker ≤ 0 bei bw=${r[0]}`);
  }
}

// Abgeleitet: Schrägbank an der Multipresse = Multipresse flach × (Schrägbank / Bankdrücken), zeilen- und stufenweise.
const smith = tables.smith_machine_bench_press.rows;
const incl = tables.incline_bench_press.rows;
const bench = tables.bench_press.rows;
const derivedRows: Row[] = smith.map((r, idx) => {
  if (incl[idx][0] !== r[0] || bench[idx][0] !== r[0]) throw new Error('Körpergewichts-Zeilen passen nicht zusammen');
  const out = [r[0]] as number[];
  for (let i = 1; i < 6; i++) out.push(Math.round(r[i] * (incl[idx][i] / bench[idx][i]) * 10) / 10);
  return out as Row;
});
tables.smith_machine_incline_bench_press = {
  name: 'Schrägbankdrücken an der Multipresse (abgeleitet)',
  url: [tables.smith_machine_bench_press.url, tables.incline_bench_press.url, tables.bench_press.url].join(' | '),
  sample: 'Abgeleitet: Multipresse flach × (Schrägbank ÷ Bankdrücken) je Körpergewicht und Stufe',
  rows: derivedRows,
};

const upper = raw.ageFactors.upperBody as number;
const out: Record<string, unknown> = {};
for (const [key, t] of Object.entries(tables)) {
  validate(key, t.rows);
  const toLn = (rows: Row[], f: number) => rows.map((r) => ({ bw: r[0], ln: r.slice(1).map((v) => +Math.log(v * f).toFixed(5)) }));
  const ref75 = t.rows.find((r) => r[0] === 75)!;
  const fit = fitLogNormal(ref75.slice(1));
  out[key] = {
    name: t.name,
    url: t.url,
    sample: t.sample,
    derived: key === 'smith_machine_incline_bench_press',
    fit75: { mu: +fit.mu.toFixed(4), sigma: +fit.sigma.toFixed(4), maxResidualLn: +fit.maxResidual.toFixed(4) },
    groups: {
      men_all: toLn(t.rows, 1),
      men_age17: toLn(t.rows, upper),
    },
    rows: t.rows,
  };
}

const generated = {
  version: raw.retrieved,
  source: 'Strength Level (strengthlevel.com), Männer, nach Körpergewicht; Altersfaktor: Symmetric Strength via FitnessVolt',
  ageFactors: raw.ageFactors,
  standards: out,
};
writeFileSync(join(root, 'src/data/standards.generated.json'), JSON.stringify(generated));
const n = Object.keys(out).length;
console.log(`✓ ${n} Referenztabellen geschrieben (Altersfaktor Oberkörper ${upper}).`);
for (const [k, v] of Object.entries(out) as [string, { fit75: { maxResidualLn: number } }][]) {
  console.log(`  ${k.padEnd(36)} Log-Normal-Restfehler @75 kg: ${(Math.exp(v.fit75.maxResidualLn) * 100 - 100).toFixed(1)} %`);
}
