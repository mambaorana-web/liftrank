/**
 * Als App installiert (iPhone-App oder Home-Bildschirm-Web-App): Onboarding ohne „Fast fertig“-Schritt,
 * Profil ohne „Auf dem Gerät installieren“. Im normalen Browser bleibt beides.
 * Aufruf: npm run build && node e2e/installed.mjs
 */
import { chromium, devices } from 'playwright';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../scripts/serve.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const server = startServer(join(root, 'dist'), 5195);
const exe = process.env.CHROME_PATH || (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
const browser = await chromium.launch({ executablePath: exe });
let failed = false;
const check = (c, m) => {
  if (!c) failed = true;
  console.log((c ? '✓ ' : '✗ ') + m);
};

async function run(installed) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  if (installed) await ctx.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
  const page = await ctx.newPage();
  await page.goto('http://localhost:5195/');
  await page.getByTestId('onb-next').click();
  await page.locator('input[type=date]').fill('2009-05-01');
  await page.getByLabel('Körpergewicht').fill('72');
  await page.getByTestId('onb-next').click();
  const label = installed ? 'App' : 'Browser';
  check((await page.locator('.onb .steps i').count()) === (installed ? 3 : 4), `${label}: ${installed ? 3 : 4} Einführungsschritte`);
  if (!installed) {
    await page.getByTestId('onb-next').click();
    check(await page.getByText('Fast fertig').isVisible(), 'Browser: Installationsschritt sichtbar');
  } else {
    check((await page.getByText('Fast fertig').count()) === 0, 'App: kein Installationsschritt');
  }
  await page.getByTestId('onb-finish').click();
  await page.getByTestId('tab-profil').click();
  await page.getByText('Einführung erneut zeigen').waitFor();
  const n = await page.getByText('Auf dem Gerät installieren').count();
  check(installed ? n === 0 : n === 1, `${label}: „Auf dem Gerät installieren“ ${installed ? 'ausgeblendet' : 'sichtbar'}`);
  await ctx.close();
}

/** Native iPhone-App (AltStore) nachgestellt: Capacitor-Brücke mit Signatur, die in 30 Stunden abläuft */
async function runNative() {
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  await ctx.addInitScript(() => {
    const calls = [];
    window.__calls = calls;
    const expires = Date.now() + 30 * 3600_000;
    window.Capacitor = {
      isNativePlatform: () => true,
      getPlatform: () => 'ios',
      nativePromise: async (plugin, method, o) => {
        calls.push({ plugin, method, o });
        if (plugin === 'LiftRankNative' && method === 'getSignature') return { expires };
        if (plugin === 'LiftRankNative' && method === 'shareFile') return { completed: true };
        if (plugin === 'LocalNotifications' && (method === 'checkPermissions' || method === 'requestPermissions')) return { display: 'granted' };
        if (plugin === 'Health' && method === 'isAvailable') return { available: false };
        return {};
      },
    };
  });
  const page = await ctx.newPage();
  await page.goto('http://localhost:5195/');
  await page.getByTestId('onb-next').click();
  await page.locator('input[type=date]').fill('2009-05-01');
  await page.getByLabel('Körpergewicht').fill('72');
  await page.getByTestId('onb-next').click();
  await page.getByTestId('onb-finish').click();
  await page.getByTestId('daily-reward').waitFor();
  await page.getByTestId('claim').click();
  await page.getByTestId('daily-reward').waitFor({ state: 'detached', timeout: 6000 }).catch(() => page.keyboard.press('Escape'));
  await page.waitForTimeout(500);
  const banner = page.getByTestId('expiry-banner');
  await banner.waitFor({ timeout: 5000 });
  check(/noch 1 Tag/.test(await banner.innerText()), 'Native: Hinweis „LiftRank in AltStore erneuern – noch 1 Tag“');
  await page.waitForTimeout(400);
  const sched = await page.evaluate(() => window.__calls.filter((c) => c.plugin === 'LocalNotifications' && c.method === 'schedule').flatMap((c) => c.o.notifications.map((n) => n.id)));
  check(sched.includes(4801) && sched.includes(4802), `Native: Erinnerungen 24 h und 3 h vorher geplant (${sched.join(', ')})`);
  await banner.getByRole('button', { name: /Backup/ }).click();
  await page.waitForTimeout(400);
  const shared = await page.evaluate(() => window.__calls.filter((c) => c.method === 'shareFile').map((c) => c.o.name));
  check(shared.some((n) => /^liftrank-backup-.*\.json$/.test(n)), `Native: Backup geht über das iOS-Teilen-Menü (${shared.join(', ')})`);
  await page.screenshot({ path: join(root, 'e2e/shots/25-ablauf-hinweis.png') });
  check((await banner.getByRole('button', { name: /Backup/ }).count()) === 0, 'Native: nach dem Backup verschwindet der Backup-Knopf im Hinweis');
  await page.waitForTimeout(1800);
  const widget = await page.evaluate(() => window.__calls.filter((c) => c.method === 'setWidgetData').map((c) => JSON.parse(c.o.json)).pop());
  check(widget && widget.expires > Date.now(), 'Native: Widget bekommt das Ablaufdatum');
  await page.getByTestId('tab-profil').click();
  check(await page.getByTestId('signature-card').isVisible(), 'Native: Profil zeigt, bis wann die App läuft');
  await page.getByTestId('signature-card').scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(root, 'e2e/shots/26-profil-ablauf.png') });
  check(await page.getByText('Mitteilung, wenn die Pause vorbei ist').isVisible(), 'Native: Schalter für die Pausen-Mitteilung');
  await ctx.close();
}

try {
  await run(false);
  await run(true);
  await runNative();
} finally {
  await browser.close();
  server.close();
}
process.exit(failed ? 1 : 0);
