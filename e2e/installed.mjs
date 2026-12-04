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

try {
  await run(false);
  await run(true);
} finally {
  await browser.close();
  server.close();
}
process.exit(failed ? 1 : 0);
