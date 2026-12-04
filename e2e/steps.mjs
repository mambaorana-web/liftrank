/**
 * E2E 2.2: Schritte (Ziel, Eintragen, Live-Zähler mit simuliertem Bewegungssensor), Schrittziel-Cinematic,
 * Flammen-Evolution (Schritte-Serie 2 → 3 Tage = „Glut“).
 * Aufruf: npm run build && node e2e/steps.mjs
 */
import { chromium, devices } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../scripts/serve.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const shots = join(root, 'e2e/shots');
mkdirSync(shots, { recursive: true });
const server = startServer(join(root, 'dist'), 5195);
const exe = process.env.CHROME_PATH || (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
const browser = await chromium.launch({ executablePath: exe });
let failed = false;
const errors = [];
const check = (c, m) => {
  if (!c) failed = true;
  console.log((c ? '✓ ' : '✗ ') + m);
};
const iso = (d) => {
  const x = new Date(Date.now() + d * 864e5);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

try {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const shot = (n) => page.screenshot({ path: join(shots, `steps-${n}.png`) });
  await page.goto('http://localhost:5195/');
  await page.getByTestId('onb-next').click();
  await page.locator('input[type=date]').fill('2009-05-01');
  await page.getByLabel('Körpergewicht').fill('72');
  await page.getByTestId('onb-next').click();
  await page.getByRole('button', { name: 'Stimmt alles' }).click();
  await page.getByTestId('onb-finish').click();
  await page.getByTestId('claim').click();
  await page.waitForTimeout(1000);
  await page.keyboard.press('Escape');

  // Karte & Sheet
  await page.getByTestId('steps-card').waitFor();
  check((await page.getByTestId('steps-today').innerText()) === '0', 'Schritte-Karte auf der Startseite (0 Schritte)');
  await page.getByTestId('steps-card').click();
  await page.getByTestId('steps-sheet').waitFor();
  check(await page.getByText('Im Browser darf LiftRank den Schrittzähler').isVisible(), 'Ehrlicher Hinweis im Browser: automatisch erst in der App');
  await page.getByRole('radio', { name: '8k' }).or(page.getByRole('button', { name: '8k' })).first().click();

  // Live-Zähler mit simuliertem Gehen (1,8 Schritte/s, 9 s)
  await page.getByTestId('live-start').click();
  await page.evaluate(
    () =>
      new Promise((res) => {
        const t0 = performance.now();
        const id = setInterval(() => {
          const t = (performance.now() - t0) / 1000;
          const ph = 2 * Math.PI * 1.8 * t;
          const v = 2.5 * (Math.max(0, Math.sin(ph)) ** 2 * 1.6 - 0.5) + 0.75 * Math.sin(2 * ph);
          window.dispatchEvent(new DeviceMotionEvent('devicemotion', { accelerationIncludingGravity: { x: 0.3 * v, y: 5.9 + 0.6 * v, z: 7.8 + 0.7 * v }, interval: 16 }));
          if (t > 9) {
            clearInterval(id);
            res(null);
          }
        }, 16);
      }),
  );
  const live = Number((await page.getByTestId('live-stop').innerText()).replace(/\D/g, ''));
  check(live >= 12 && live <= 19, `Live-Zähler: ${live} Schritte bei ~16 simulierten`);
  await shot('01-live');
  await page.getByTestId('live-stop').click();
  await page.waitForTimeout(400);

  // Vortage als erfüllt in die Datenbank schreiben → Serie 2; heute eintragen → Serie 3 = Glut
  await page.keyboard.press('Escape');
  await page.evaluate(
    ([d1, d2]) =>
      new Promise((res, rej) => {
        const r = indexedDB.open('liftrank');
        r.onsuccess = () => {
          const db = r.result;
          const tx = db.transaction('meta', 'readwrite');
          const st = tx.objectStore('meta');
          const g = st.get('steps');
          g.onsuccess = () => {
            const v = g.result;
            v.days[d1] = { steps: 9100, source: 'manual', updatedAt: Date.now() };
            v.days[d2] = { steps: 12400, source: 'manual', updatedAt: Date.now() };
            v.goal = 8000;
            st.put(v);
          };
          tx.oncomplete = () => res(null);
          tx.onerror = () => rej(tx.error);
        };
      }),
    [iso(-2), iso(-1)],
  );
  await page.reload();
  await page.getByTestId('steps-card').waitFor();
  await page.waitForTimeout(800);
  check((await page.locator('[data-testid="flame-evolution"]').count()) === 0, 'Serie 2 (Funke): noch kein großes Kino');
  await page.getByTestId('steps-card').click();
  await page.getByLabel('Schritte heute', { exact: true }).fill('8600');
  await page.getByTestId('steps-save').click();
  await page.keyboard.press('Escape');

  const evo = page.getByTestId('flame-evolution');
  await evo.waitFor({ timeout: 4000 });
  await page.waitForTimeout(1050);
  await shot('02-evolution-blitz');
  await page.waitForTimeout(1300);
  await shot('03-evolution');
  check((await evo.innerText()).includes('Glut') && (await evo.innerText()).includes('3 Tage'), 'Flammen-Evolution: „Glut“ nach 3 Tagen Schritte-Serie');
  await page.getByTestId('flame-continue').click();
  const sc = page.getByTestId('steps-cinematic');
  await sc.waitFor({ timeout: 3000 });
  await page.waitForTimeout(2100);
  await shot('04-schrittziel');
  check((await sc.innerText()).includes('Schrittziel geknackt'), 'Schrittziel-Cinematic erscheint danach');
  check(!(await sc.innerText()).includes('Coins'), 'Eingetippte Schritte bringen keine Coins');
  await page.getByTestId('steps-continue').click();
  await page.waitForTimeout(300);
  await page.reload();
  await page.getByTestId('steps-card').waitFor();
  await page.waitForTimeout(1200);
  check((await page.locator('.cin').count()) === 0, 'Nach Neuladen kein erneutes Kino (nur einmal pro Stufe/Tag)');
  check((await page.getByTestId('steps-today').innerText()).replace(/\D/g, '') === '8600', 'Heutige Schritte gespeichert (8.600)');
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('05-start');
  await ctx.close();
} catch (e) {
  failed = true;
  console.error(e);
} finally {
  await browser.close();
  server.close();
}
check(errors.length === 0, `Keine Konsolenfehler${errors.length ? ': ' + errors.join(' | ') : ''}`);
process.exit(failed ? 1 : 0);
