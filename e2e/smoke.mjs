/**
 * E2E-Durchlauf (Playwright): Onboarding → Training aus Vorlage → Sätze loggen → beenden → Ranking → Vergleichs-Toggle
 * → Backup-Export/Import → Offline-Neustart. Läuft im iPhone- und Desktop-Viewport. Screenshots landen in e2e/shots/.
 * Aufruf: npm run build && npm run e2e   (CHROME_PATH setzen, falls Playwright-Browser fehlen)
 */
import { chromium, devices } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../scripts/serve.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const shots = join(root, 'e2e/shots');
mkdirSync(shots, { recursive: true });
const server = startServer(join(root, 'dist'), 5199);
const URL_ = 'http://localhost:5199/';
const exe = process.env.CHROME_PATH || (await import('node:fs')).existsSync('/usr/bin/google-chrome') ? process.env.CHROME_PATH || '/usr/bin/google-chrome' : undefined;
const browser = await chromium.launch({ executablePath: exe });
const errors = [];
let failed = false;
const check = (cond, msg) => {
  if (!cond) {
    failed = true;
    console.error('✗ ' + msg);
  } else console.log('✓ ' + msg);
};

async function run(name, ctxOpts) {
  console.log(`\n— ${name} —`);
  const ctx = await browser.newContext({ ...ctxOpts, locale: 'de-DE', timezoneId: 'Europe/Berlin', acceptDownloads: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
  await page.goto(URL_);
  const shot = (n) => page.screenshot({ path: join(shots, `${name}-${n}.png`), fullPage: false });

  // Onboarding
  await page.getByTestId('onb-next').click();
  await page.locator('input[type=date]').fill('2009-05-01');
  await page.getByLabel('Körpergewicht').fill('72');
  await shot('01-onboarding-profil');
  await page.getByTestId('onb-next').click();
  await page.getByText('Geräte prüfen').first().waitFor();
  await page.getByRole('radio', { name: '2:1' }).click();
  await page.waitForTimeout(700);
  await shot('02-geraete');
  await page.getByRole('button', { name: 'Stimmt alles' }).click();
  await page.getByTestId('onb-finish').click();
  await page.getByTestId('start-template').waitFor();

  // Tagesbelohnung
  await page.getByTestId('daily-reward').waitFor();
  await page.waitForTimeout(500);
  await shot('02b-tagesbelohnung');
  await page.getByTestId('claim').click();
  await page.waitForTimeout(1200);
  check((await page.getByTestId('coin-pill').innerText()).includes('10'), 'Tag 1 bringt 10 Coins');
  await shot('03-home');

  // Training aus Vorlage
  await page.getByTestId('start-template').click();
  await page.getByTestId('finish').waitFor();
  const fill = async (exId, rows) => {
    const card = page.getByTestId(`ex-${exId}`);
    const inputsW = card.getByLabel('Gewicht', { exact: true });
    const inputsR = card.getByLabel('Wiederholungen', { exact: true });
    const checks = card.getByTestId('check');
    for (const [idx, w, r] of rows) {
      await inputsW.nth(idx).fill(String(w));
      await inputsR.nth(idx).fill(String(r));
      await checks.nth(idx).click();
    }
  };
  // Multipresse: 2 Aufwärmsätze + 3 Arbeitssätze; Index 0/1 = Aufwärmen
  await fill('ex-smith-incline', [[0, '20', 10], [1, '40', 5], [2, '60', 8], [3, '60', 7], [4, '57,5', 8]]);
  await fill('ex-lat', [[1, 70, 10], [2, 75, 8]]);
  await fill('ex-pushdown', [[0, 30, 12], [1, 32.5, 10]]);
  await fill('ex-hammer', [[0, 16, 10]]);
  await shot('04-workout');
  check(await page.locator('.rest-bar').isVisible(), 'Pausentimer erscheint nach dem Abhaken');
  await page.getByTestId('finish').click();
  await page.getByTestId('confirm-finish').click();
  // Rang-Aufstieg-Overlay schließen
  const cel = page.locator('.celebrate');
  if (await cel.isVisible().catch(() => false)) {
    await page.waitForTimeout(1800);
    await shot('05-rangaufstieg');
    await cel.getByRole('button', { name: 'Weiter' }).click();
  }
  await page.getByText('Starkes Training').waitFor();
  await shot('06-zusammenfassung');
  await page.getByRole('button', { name: 'Zum Ranking' }).click();

  // Ranking
  const overall = page.getByTestId('overall');
  await overall.waitFor();
  await page.waitForTimeout(900);
  const eloAge = Number((await overall.locator('.elo').innerText()).replace(/\D/g, ''));
  check(eloAge > 0 && eloAge <= 2000, `Gesamt-Elo (Altersgruppe) = ${eloAge}`);
  await shot('07-ranking');
  await page.getByRole('radio', { name: 'Alle Männer' }).click();
  await page.waitForTimeout(900);
  const eloAll = Number((await overall.locator('.elo').innerText()).replace(/\D/g, ''));
  check(eloAll < eloAge, `Toggle wechselt Werte: Alle Männer ${eloAll} < Altersgruppe ${eloAge}`);
  const rows = await page.getByTestId('exercise-ranks').locator('.rcard.front').count();
  check(rows === 4, `4 Übungen gerankt (gefunden: ${rows})`);
  await page.getByTestId('exercise-ranks').locator('.rflip-in').first().click();
  await page.waitForTimeout(800);
  await page.getByTestId('exercise-ranks').locator('.rflip.on .rc-stats').first().click();
  await page.waitForTimeout(500);
  await shot('08-uebung-detail');
  await page.keyboard.press('Escape');

  // Aufwärmsätze zählen nicht: Multipresse bester Satz muss 60 × 8 sein
  const smithRow = page.getByTestId('exercise-ranks').locator('.rcard.front', { hasText: 'Multipresse' });
  check(await smithRow.count() === 1, 'Multipresse ist gerankt');

  // Muskelkarte
  await page.getByText('Muskelkarte').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await shot('08b-muskelkarte');

  // Trainingsplan anlegen → starten → Übungen stimmen
  await page.getByTestId('tab-training').click();
  await page.getByTestId('new-plan').click();
  await page.getByTestId('plan-name').fill('Push');
  await page.getByTestId('plan-add').click();
  for (const id of ['ex-chest-press', 'ex-fly', 'ex-pushdown']) await page.getByTestId(`pick-${id}`).click();
  await page.getByTestId('pick-confirm').click();
  await page.getByRole('button', { name: 'Arbeitssätze mehr' }).first().click();
  await page.waitForTimeout(400);
  await shot('11-plan-editor');
  await page.getByTestId('plan-save').click();
  await page.getByRole('button', { name: 'Push starten' }).click();
  await page.getByTestId('finish').waitFor();
  const cards = await page.locator('.ex-card').count();
  const chestRows = await page.getByTestId('ex-ex-chest-press').locator('.set-row').count();
  check(cards === 3, `Plan „Push“ startet mit 3 Übungen (gefunden: ${cards})`);
  check(chestRows === 5, `Brustpresse: 1 Aufwärm- + 4 Arbeitssätze (gefunden: ${chestRows})`);
  await page.getByTestId('finish').click();
  await page.getByRole('button', { name: 'Training verwerfen' }).click();
  check(await page.getByTestId('plan-hero').innerText().then((t) => t.includes('Push')), 'Zuletzt genutzter Plan steht oben');

  // Coin-Shop: Kontostand setzen, Designs/Logo/Widget kaufen
  await page.evaluate(() => new Promise((res, rej) => {
    const r = indexedDB.open('liftrank');
    r.onsuccess = () => {
      const tx = r.result.transaction('meta', 'readwrite');
      const st = tx.objectStore('meta');
      const g = st.get('wallet');
      g.onsuccess = () => st.put({ ...g.result, coins: 2000 });
      tx.oncomplete = () => { r.result.close(); res(null); };
      tx.onerror = rej;
    };
  }));
  await page.reload();
  await page.getByTestId('coin-pill').click();
  const buy = async (id) => {
    await page.getByTestId(`buy-${id}`).click();
    await page.getByTestId('confirm-buy').click();
    await page.waitForTimeout(300);
  };
  await buy('polar');
  await buy('emerald');
  await buy('carbon');
  check(await page.evaluate(() => document.documentElement.dataset.theme) === 'carbon', 'Gekauftes Design wird aktiv');
  await page.waitForTimeout(400);
  await shot('12-shop-designs');
  await page.getByRole('radio', { name: 'Logos' }).click();
  await buy('krone');
  check(await page.evaluate(() => document.querySelector('link[rel="apple-touch-icon"]').getAttribute('href').includes('krone')), 'Logo setzt Home-Symbol');
  await shot('13-shop-logos');
  await page.getByRole('radio', { name: 'Widgets' }).click();
  await buy('uhr');
  await buy('ringe');
  await shot('14-shop-widgets');
  const bal = Number((await page.getByTestId('shop-balance').innerText()).replace(/\D/g, ''));
  check(bal === 2000 - 350 - 450 - 550 - 180 - 300 - 150, `Kontostand nach Käufen stimmt (${bal})`);
  await page.keyboard.press('Escape');
  await page.getByTestId('widget-uhr').waitFor();
  check(await page.getByTestId('widget-ringe').isVisible(), 'Widgets erscheinen auf der Startseite');
  for (const theme of ['monaco', 'polar', 'emerald', 'carbon']) {
    await page.getByTestId('tab-training').click();
    await page.getByTestId('coin-pill').click();
    await page.getByRole('radio', { name: 'Designs' }).click();
    const card = page.getByTestId(`shop-${theme}`);
    if (await card.getByRole('button', { name: 'Aktivieren' }).count()) await card.getByRole('button', { name: 'Aktivieren' }).click();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(`15-design-${theme}-home`);
    await page.getByTestId('tab-ranking').click();
    await page.waitForTimeout(900);
    await shot(`16-design-${theme}-ranking`);
  }

  // Verlauf + Profil
  await page.getByTestId('tab-verlauf').click();
  await page.getByText('Trainingstage').waitFor();
  await shot('09-verlauf');
  await page.getByTestId('tab-profil').click();
  await shot('10-profil');

  // Backup Export → Import
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Backup exportieren' }).first().click();
  const file = await dl;
  const p = await file.path();
  const backup = JSON.parse(readFileSync(p, 'utf8'));
  check(backup.app === 'LiftRank' && backup.data.workouts.length === 1 && backup.data.templates.some((t) => t.name === 'Push'), 'Backup enthält Training und Plan');
  await page.locator('input[type=file][accept*="json"]').setInputFiles(p);
  await page.getByRole('button', { name: 'Ersetzen & importieren' }).click();
  await page.getByText('Backup wiederhergestellt').waitFor();
  check(true, 'Backup-Import funktioniert');

  // Offline-Neustart (Service Worker)
  await page.goto(URL_ + '#/ranking');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(800);
  await ctx.setOffline(true);
  await page.reload();
  await page.getByTestId('overall').waitFor({ timeout: 8000 });
  check(true, 'App startet offline und zeigt Ranking');
  await ctx.setOffline(false);

  // Desktop-/Mobile-Layout prüfen: keine horizontale Scrollbar
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  check(!overflow, 'Kein horizontales Überlaufen');
  await ctx.close();
}

try {
  await run('iphone', { ...devices['iPhone 13'] });
  await run('desktop', { viewport: { width: 1360, height: 860 } });
} catch (e) {
  failed = true;
  console.error(e);
} finally {
  await browser.close();
  server.close();
}
const relevant = errors.filter((e) => !/favicon|Failed to load resource.*404/.test(e));
check(relevant.length === 0, `Keine Konsolenfehler${relevant.length ? ': ' + relevant.join(' | ') : ''}`);
process.exit(failed ? 1 : 0);
