/**
 * E2E 2.7 „Mein Weg“ (Fortschrittsfotos), iPhone-13- und Desktop-Viewport. Kamera über die Datei-Auswahl (Testbild aus Canvas).
 * Training beenden → „Foto machen“ → Bild wählen → speichern → +5 Coins → zweites Foto → keine Coins → Galerie 2 Bilder
 * → Vollbild wischen → Vergleich → Zeitraffer → löschen → „Zuletzt gelöscht“ → wiederherstellen → „Fotos sichern“ (ZIP)
 * → frisches Profil importiert die ZIP.
 * Aufruf: npm run build && node e2e/photos.mjs
 */
import { chromium, devices } from 'playwright';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../scripts/serve.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const shots = join(root, 'e2e/shots');
mkdirSync(shots, { recursive: true });
const server = startServer(join(root, 'dist'), 5197);
const URL_ = 'http://localhost:5197/';
const exe = process.env.CHROME_PATH || (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
const browser = await chromium.launch({ executablePath: exe });
const errors = [];
let failed = false;
const check = (cond, msg) => {
  if (!cond) {
    failed = true;
    console.error('✗ ' + msg);
  } else console.log('✓ ' + msg);
};

/** Testbild (Hochformat, Figur + Datum) als JPEG-Buffer – im Browser gezeichnet */
async function testImage(page, hue, label) {
  const b64 = await page.evaluate(
    ([hue, label]) => {
      const c = document.createElement('canvas');
      c.width = 900;
      c.height = 1200;
      const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, 0, 1200);
      g.addColorStop(0, `hsl(${hue},40%,30%)`);
      g.addColorStop(1, `hsl(${hue + 40},40%,12%)`);
      x.fillStyle = g;
      x.fillRect(0, 0, 900, 1200);
      x.fillStyle = `hsl(${hue},30%,70%)`;
      x.beginPath();
      x.arc(450, 260, 110, 0, Math.PI * 2);
      x.fill();
      x.beginPath();
      x.moveTo(250, 1200);
      x.quadraticCurveTo(220, 460, 450, 420);
      x.quadraticCurveTo(680, 460, 650, 1200);
      x.fill();
      x.fillStyle = '#fff';
      x.font = 'bold 70px sans-serif';
      x.textAlign = 'center';
      x.fillText(label, 450, 1120);
      return c.toDataURL('image/jpeg', 0.9).split(',')[1];
    },
    [hue, label],
  );
  return Buffer.from(b64, 'base64');
}

async function onboard(page) {
  await page.goto(URL_);
  await page.getByTestId('onb-next').click();
  await page.locator('input[type=date]').fill('2009-05-01');
  await page.getByLabel('Körpergewicht').fill('72');
  await page.getByTestId('onb-next').click();
  await page.getByText('Geräte prüfen').first().waitFor();
  await page.getByRole('button', { name: 'Stimmt alles' }).click();
  await page.getByTestId('onb-finish').click();
  await page.getByTestId('daily-reward').waitFor();
  await page.getByTestId('claim').click();
  await page.getByTestId('daily-reward').waitFor({ state: 'detached', timeout: 6000 }).catch(() => undefined);
  await page.waitForTimeout(600);
}

const coins = async (page) => Number((await page.getByTestId('coin-pill').first().innerText()).replace(/\D/g, ''));

async function run(name, ctxOpts) {
  console.log(`\n— ${name} —`);
  const ctx = await browser.newContext({ ...ctxOpts, locale: 'de-DE', timezoneId: 'Europe/Berlin', acceptDownloads: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
  const shot = (n) => page.screenshot({ path: join(shots, `${n}-${name}.png`) });
  await onboard(page);
  const imgA = await testImage(page, 220, 'A');
  const imgB = await testImage(page, 300, 'B');

  // Training beenden → Zusammenfassung fragt nach einem Foto
  await page.getByTestId('start-template').click();
  await page.getByTestId('finish').waitFor();
  const card = page.getByTestId('ex-ex-lat');
  await card.getByLabel('Gewicht', { exact: true }).nth(1).fill('70');
  await card.getByLabel('Wiederholungen', { exact: true }).nth(1).fill('10');
  await card.getByTestId('check').nth(1).click();
  await page.getByTestId('finish').click();
  await page.getByTestId('confirm-finish').click();
  const cel = page.locator('.celebrate');
  await page.waitForTimeout(600);
  if (await cel.isVisible().catch(() => false)) await cel.getByRole('button', { name: 'Weiter' }).click();
  await page.getByText('Starkes Training').waitFor();
  check(await page.getByTestId('summary-photo').isVisible(), 'Zusammenfassung fragt „Fortschrittsfoto machen?“');
  const before = await coins(page);
  await page.getByTestId('summary-photo-go').click();
  await page.getByTestId('capture-start').waitFor();
  check((await page.getByTestId('photo-intro').count()) === 0, 'Aufnahme öffnet direkt ohne Hinweis-Popup');
  await page.waitForTimeout(400);
  await shot('30-aufnahme-start');
  await page.getByTestId('photo-file').setInputFiles({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: imgA });
  await page.getByTestId('photo-editor').waitFor();
  await page.locator('.pe-view img').waitFor();
  await page.getByTestId('face-toggle').click();
  await page.getByTestId('cover-panel').waitFor();
  check((await page.getByTestId('cover-shape').count()) === 1, 'Verbergen startet mit einem Oval');
  await page.getByTestId('cover-add-bar').click();
  check((await page.getByTestId('cover-shape').count()) === 2, 'Zweite Form (Balken) hinzugefügt');
  await page.getByTestId('cover-style-night').click();
  await page.getByTestId('cover-undo').click();
  check((await page.getByTestId('cover-shape').count()) === 1, 'Rückgängig entfernt den Balken wieder');
  await page.waitForTimeout(400);
  const covered = await page.getByTestId('cover-preview').evaluate((c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++;
    return n / (c.width * c.height);
  });
  check(covered > 0.03 && covered < 0.5, `Live-Vorschau verdeckt einen Teil des Bildes (${(covered * 100).toFixed(1)} %)`);
  await shot('31-bearbeiten');
  await page.getByTestId('photo-note').fill('Push-Tag');
  await page.getByTestId('photo-save').click();
  await page.getByTestId('photo-done').waitFor();
  check(await page.getByTestId('photo-coins').isVisible(), 'Erstes Foto des Tages: +5 Coins angezeigt');
  await page.waitForTimeout(500);
  await shot('32-gespeichert');
  await page.getByTestId('photo-finish').click();
  await page.waitForTimeout(400);
  check((await coins(page)) === before + 5, `Kontostand +5 (${before} → ${await coins(page)})`);

  // Startseite: „Heute erledigt“
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  const home = page.getByTestId('photo-home');
  await home.scrollIntoViewIfNeeded();
  check(/Heute erledigt/.test(await home.innerText()), 'Startseite: „Heute erledigt ✓“');

  // Zweites Foto über die Galerie → keine Coins
  await home.getByRole('button', { name: 'Mein Weg öffnen' }).click();
  await page.getByTestId('gallery-lock').waitFor();
  await page.waitForTimeout(300);
  await shot('33-galerie-gesperrt');
  await page.getByTestId('gallery-lock').click();
  await page.getByTestId('gallery').waitFor();
  await page.getByTestId('gallery-add').click();
  await page.getByTestId('capture-start').waitFor();
  await page.getByTestId('photo-file').setInputFiles({ name: 'b.jpg', mimeType: 'image/jpeg', buffer: imgB });
  await page.locator('.pe-view img').waitFor();
  await page.getByTestId('photo-save').click();
  await page.getByTestId('photo-done').waitFor();
  check(await page.getByTestId('photo-nocoins').isVisible(), 'Zweites Foto am selben Tag: keine Coins');
  check((await coins(page)) === before + 5, 'Kontostand bleibt gleich');
  await page.getByTestId('open-gallery-after').click();
  await page.waitForTimeout(500);
  const thumbs = page.getByTestId('gallery-thumb');
  check((await thumbs.count()) === 2, `Galerie zeigt 2 Fotos (${await thumbs.count()})`);
  await page.waitForTimeout(400);
  await shot('34-galerie');
  await page.getByTestId('thumb-fav').first().click();
  check((await page.getByTestId('thumb-fav').first().getAttribute('aria-pressed')) === 'true', 'Stern auf dem Galeriebild markiert den Favoriten');
  await page.getByRole('button', { name: '★ Favoriten' }).click();
  check((await thumbs.count()) === 1, 'Filter „Favoriten“ zeigt das markierte Foto');
  await page.getByRole('button', { name: 'Alle', exact: true }).click();
  // Auswählen → Löschen → Rückgängig
  await page.getByTestId('gallery-select').click();
  await thumbs.first().click();
  check(/1/.test(await page.getByTestId('select-bar').innerText()), 'Auswahl: 1 Foto ausgewählt');
  await page.getByTestId('select-delete').click();
  await page.getByTestId('select-delete-confirm').click();
  check((await thumbs.count()) === 1, 'Ausgewähltes Foto gelöscht');
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await page.waitForTimeout(300);
  check((await thumbs.count()) === 2, 'Rückgängig holt das Foto zurück');

  // Vollbild + wischen
  await thumbs.first().click();
  const viewer = page.getByTestId('photo-viewer');
  await viewer.waitFor();
  await page.getByTestId('viewer-img').waitFor();
  await page.waitForTimeout(500);
  await shot('35-betrachter');
  check(/1 von 2/.test(await viewer.innerText()), 'Betrachter zeigt „1 von 2“');
  const box = await page.getByTestId('viewer-stage').boundingBox();
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height / 2, { steps: 6 });
  await page.mouse.move(box.x + box.width * 0.15, box.y + box.height / 2, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  check(/2 von 2/.test(await viewer.innerText()), 'Wischen zeigt das nächste Foto');
  check(/Push-Tag/.test(await viewer.innerText()), 'Notiz wird angezeigt');

  // Vergleich
  await page.getByTestId('viewer-img').waitFor();
  await viewer.getByRole('button', { name: 'Neueres Foto' }).click();
  await page.waitForTimeout(300);
  await page.getByTestId('viewer-compare').click();
  const cmp = page.getByTestId('photo-compare');
  await cmp.waitFor();
  const sl = await page.getByTestId('compare-slider').boundingBox();
  await page.mouse.click(sl.x + sl.width * 0.3, sl.y + sl.height * 0.5);
  await page.waitForTimeout(700);
  await shot('36-vergleich');
  check(/Tage? dazwischen/.test(await cmp.innerText()), 'Vergleich zeigt Zeitabstand');
  await cmp.getByRole('radio', { name: 'Nebeneinander' }).click();
  await page.waitForTimeout(300);
  check((await cmp.locator('.pc-side figure').count()) === 2, 'Nebeneinander-Ansicht');
  await cmp.getByRole('button', { name: 'Schließen' }).click();

  // Zeitraffer
  await page.getByTestId('gallery-timelapse').click();
  const tl = page.getByTestId('photo-timelapse');
  await tl.waitFor();
  await page.waitForTimeout(1200);
  const seen = new Set();
  for (let k = 0; k < 8; k++) {
    seen.add(await page.getByTestId('timelapse-canvas').getAttribute('data-frame'));
    await page.waitForTimeout(110);
  }
  check(seen.size > 1, `Zeitraffer läuft (Bilder ${[...seen].join(', ')})`);
  await shot('37-zeitraffer');
  await tl.getByRole('button', { name: 'Schließen' }).click();

  // Löschen → Zuletzt gelöscht → wiederherstellen
  await thumbs.first().click();
  await viewer.waitFor();
  await page.getByTestId('viewer-delete').click();
  await page.getByTestId('viewer-delete-confirm').click();
  await page.waitForTimeout(300);
  await viewer.getByRole('button', { name: 'Schließen' }).click();
  await page.waitForTimeout(300);
  check((await thumbs.count()) === 1, 'Nach dem Löschen 1 Foto in der Galerie');
  await page.getByTestId('trash-toggle').click();
  check((await page.getByTestId('trash-row').count()) === 1, '„Zuletzt gelöscht“ enthält das Foto');
  await page.getByTestId('restore').click();
  await page.waitForTimeout(300);
  check((await thumbs.count()) === 2, 'Wiederhergestellt: 2 Fotos');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);

  // Fotos sichern (ZIP)
  await page.getByTestId('tab-profil').click();
  await page.getByTestId('photo-settings').scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  await shot('38-profil-mein-weg');
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), page.getByTestId('photos-export').click()]);
  const zipPath = join(shots, `fotos-${name}.zip`);
  await dl.saveAs(zipPath);
  const zip = readFileSync(zipPath);
  check(dl.suggestedFilename().endsWith('.zip') && zip.readUInt32LE(0) === 0x04034b50 && zip.length > 20000, `„Fotos sichern“ liefert ZIP (${Math.round(zip.length / 1024)} KB)`);
  // EXIF/GPS: gespeicherte JPEGs dürfen keinen Exif-Block enthalten
  check(!zip.includes(Buffer.from('Exif\0\0')), 'Gespeicherte Fotos ohne EXIF-Daten');

  // Frisches Profil importiert die ZIP
  const ctx2 = await browser.newContext({ ...ctxOpts, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  const p2 = await ctx2.newPage();
  p2.on('pageerror', (e) => errors.push(`${name}/import: ${e.message}`));
  p2.on('console', (m) => m.type() === 'error' && errors.push(`${name}/import: ${m.text()}`));
  await onboard(p2);
  await p2.getByTestId('tab-profil').click();
  await p2.getByTestId('photos-import').setInputFiles(zipPath);
  await p2.getByText(/2 Fotos importiert/).waitFor({ timeout: 8000 });
  check(true, 'Import: „2 Fotos importiert“');
  await p2.getByTestId('profile-open-gallery').click();
  await p2.getByTestId('gallery-lock').click();
  await p2.getByTestId('gallery').waitFor();
  check((await p2.getByTestId('gallery-thumb').count()) === 2, 'Importierte Fotos erscheinen in der Galerie');
  await ctx2.close();
  await ctx.close();
}

try {
  await run('iphone', { ...devices['iPhone 13'] });
  await run('desktop', { viewport: { width: 1280, height: 860 } });
} catch (e) {
  failed = true;
  console.error('✗ Abbruch:', e.message);
} finally {
  await browser.close();
  server.close();
}
const relevant = errors.filter((e) => !/favicon|ERR_FILE_NOT_FOUND/.test(e));
check(relevant.length === 0, `Keine Laufzeitfehler${relevant.length ? ': ' + relevant.slice(0, 5).join(' | ') : ''}`);
process.exit(failed ? 1 : 0);
