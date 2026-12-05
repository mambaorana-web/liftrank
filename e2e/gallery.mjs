/**
 * Rang-Galerie und Hammer-Strength-Geräte: Backup mit Sätzen über viele Stufen importieren,
 * Galerie-Karten (Stufe, Elo, Kg, Wdh.) prüfen, Hammer-Gerät zu „Mein Gym“ hinzufügen. Screenshots in e2e/shots.
 * Aufruf: npm run build && node e2e/gallery.mjs
 */
import { chromium } from 'playwright';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../scripts/serve.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const shots = join(root, 'e2e/shots');
mkdirSync(shots, { recursive: true });
const server = startServer(join(root, 'dist'), 5196);
const exe = process.env.CHROME_PATH || (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
const browser = await chromium.launch({ executablePath: exe });
let failed = false;
const check = (c, m) => {
  if (!c) failed = true;
  console.log((c ? '✓ ' : '✗ ') + m);
};

const SETS = [
  ['ex-smith-incline', 150, 8], ['ex-fly', 145, 9], ['ex-lat', 120, 8], ['ex-row', 110, 10], ['ex-db-preacher', 24, 8],
  ['ex-hammer', 18, 10], ['ex-pushdown', 35, 10], ['ex-cable-curl', 12, 8], ['hs-il-shoulder', 70, 8], ['hs-hack-squat', 120, 10],
  ['ex-chest-press', 60, 6], ['ex-overhead', 50, 12],
];

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://localhost:5196/');
  await page.getByTestId('onb-next').click();
  await page.locator('input[type=date]').fill('2009-05-01');
  await page.getByLabel('Körpergewicht').fill('75');
  await page.getByTestId('onb-next').click();
  await page.getByTestId('onb-next').click();
  await page.getByTestId('onb-finish').click();
  await page.getByTestId('daily-reward').waitFor();
  await page.getByTestId('claim').click();
  await page.waitForTimeout(1200);
  await page.getByTestId('tab-profil').click();
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Backup exportieren' }).first().click();
  const b = JSON.parse(readFileSync(await (await dl).path(), 'utf8'));
  const t = Date.now() - 86400000;
  b.data.workouts = [{
    id: 'w-gal', createdAt: t, updatedAt: t, deletedAt: null, name: 'Test', startedAt: t - 3600000, endedAt: t,
    exercises: SETS.map(([id, w, r], i) => ({ id: 'we' + i, exerciseId: id, sets: [{ id: 's' + i, type: 'work', weight: w, reps: r, done: true, doneAt: t - 1000 }] })),
  }];
  const f = join(shots, '_gallery-backup.json');
  writeFileSync(f, JSON.stringify(b));
  await page.locator('input[type=file][accept*="json"]').setInputFiles(f);
  await page.getByRole('button', { name: 'Ersetzen & importieren' }).click();
  await page.getByText('Backup wiederhergestellt').waitFor();

  await page.getByTestId('tab-ranking').click();
  await page.getByText('Rang-Galerie').scrollIntoViewIfNeeded();
  const cards = page.getByTestId('exercise-ranks').locator('.rcard.front');
  await cards.first().waitFor();
  const n = await cards.count();
  check(n === SETS.length, `${SETS.length} Karten in der Galerie (gefunden: ${n})`);
  const smith = page.getByTestId('rcard-ex-smith-incline');
  check((await smith.locator('.front .v.kg').innerText()).includes('150') && (await smith.locator('.front .v.reps').innerText()) === '8', 'Karte zeigt bestes Gewicht und Wiederholungen');
  check(/\d+ Elo/.test(await smith.locator('.front .rc-elo').innerText()), 'Karte zeigt Elo');
  // Umdrehen: Rückseite mit Datum des Rang-Satzes
  await smith.locator('.rflip-in').click();
  await page.waitForTimeout(900);
  check(await smith.evaluate((el) => el.classList.contains('on')), 'Karte dreht sich beim Antippen');
  const date = new Date(Date.now() - 86400000).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric', year: 'numeric' });
  check((await smith.locator('.rc-date').innerText()) === date, `Rückseite zeigt Datum des Rang-Satzes (${date})`);
  check((await smith.locator('.rc-meta').innerText()).includes('zählt noch 20 Tage'), 'Rückseite zeigt, wie lange der Satz noch zählt');
  await page.locator('.section-title', { hasText: 'Rang-Galerie' }).evaluate((el) => el.scrollIntoView());
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(shots, '23-karte-rueckseite.png') });
  await smith.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  await smith.screenshot({ path: join(shots, '23b-karte-rueckseite-nah.png') });
  // Als Bild teilen (Desktop: Download)
  const [shareDl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), smith.getByTestId('share-ex-smith-incline').click()]);
  const pngPath = join(shots, '24-rangkarte-teilen.png');
  await shareDl.saveAs(pngPath);
  const png = readFileSync(pngPath);
  check(shareDl.suggestedFilename().endsWith('.png') && png.length > 30000 && png.readUInt32BE(16) === 1080 && png.readUInt32BE(20) === 1350, `Rangkarte als Bild 1080 × 1350 (${shareDl.suggestedFilename()}, ${Math.round(png.length / 1024)} KB)`);
  await smith.getByRole('button', { name: 'Rang-Statistiken' }).click();
  await page.waitForTimeout(500);
  check(await page.locator('.sheet').filter({ hasText: 'Geräte-Einstellungen' }).count() > 0, '„Rang-Statistiken“ öffnet die Übungsdetails');
  check(await page.getByTestId('forecast').count() === 1, 'Übungsdetails zeigen die Prognose');
  await page.screenshot({ path: join(shots, '27-prognose.png') });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  const hack = page.getByTestId('rcard-hs-hack-squat');
  check(await hack.count() === 1, 'Hammer-Strength-Gerät wird gerankt');
  await page.waitForTimeout(1600);
  await page.locator('.section-title', { hasText: 'Rang-Galerie' }).evaluate((el) => el.scrollIntoView());
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(shots, '20-rang-galerie.png') });
  await page.mouse.wheel(0, 700);
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(shots, '21-rang-galerie-2.png') });

  // Filter Beine
  await page.locator('.gallery-tools .chip', { hasText: 'Beine' }).click();
  check((await cards.count()) === 1, 'Filter „Beine“ zeigt nur Beinübungen');

  // Übungen: Hammer-Bereich, Gerät zu „Mein Gym“
  await page.goto('http://localhost:5196/#/uebungen');
  await page.getByTestId('toggle-hammer').click();
  await page.getByText('Iso-Lateral Schrägbankdrücken').first().click();
  await page.getByTestId('toggle-mygym').click();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  const mine = await page.locator('.section-title', { hasText: 'Mein Gym' }).locator('xpath=following-sibling::div[1]').innerText();
  check(mine.includes('Iso-Lateral Schrägbankdrücken'), 'Hammer-Gerät steht danach in „Mein Gym“');
  await page.screenshot({ path: join(shots, '22-hammer-geraete.png'), fullPage: false });
  check(errors.length === 0, `Keine Laufzeitfehler${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
} finally {
  await browser.close();
  server.close();
}
process.exit(failed ? 1 : 0);
