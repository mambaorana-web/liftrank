/**
 * App-Store-Screenshots (6,9″-iPhone, 1320 × 2868 px) mit Beispieldaten.
 * Aufruf: npm run build && npx tsx e2e/store-screenshots.mjs  → Dateien in store/
 */
import { chromium, devices } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../scripts/serve.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'store');
mkdirSync(out, { recursive: true });
const server = startServer(join(root, 'dist'), 5196);
const exe = process.env.CHROME_PATH || (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
const browser = await chromium.launch({ executablePath: exe });
const ctx = await browser.newContext({ ...devices['iPhone 15 Pro Max'], viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
const page = await ctx.newPage();
const shot = async (name) => {
  await page.waitForTimeout(900);
  await page.screenshot({ path: join(out, `${name}.png`) });
  console.log('✓ ' + name);
};

try {
  await page.goto('http://localhost:5196/');
  await page.getByTestId('onb-next').click();
  await page.locator('input[type=date]').fill('2009-05-01');
  await page.getByLabel('Körpergewicht').fill('72');
  await page.getByTestId('onb-next').click();
  await page.getByRole('button', { name: 'Stimmt alles' }).click();
  await page.getByTestId('onb-finish').click();
  await page.getByTestId('claim').click();
  await page.waitForTimeout(1200);
  await page.keyboard.press('Escape');

  // Ein Training mit ordentlichen Werten
  await page.getByTestId('start-template').click();
  await page.getByTestId('finish').waitFor();
  const fill = async (exId, rows) => {
    const card = page.getByTestId(`ex-${exId}`);
    for (const [idx, w, r] of rows) {
      await card.getByLabel('Gewicht', { exact: true }).nth(idx).fill(String(w));
      await card.getByLabel('Wiederholungen', { exact: true }).nth(idx).fill(String(r));
      await card.getByTestId('check').nth(idx).click();
    }
  };
  await fill('ex-smith-incline', [[0, 30, 10], [1, 50, 5], [2, 80, 8], [3, 80, 8], [4, '77,5', 8]]);
  await fill('ex-lat', [[1, 80, 10], [2, 85, 8]]);
  await fill('ex-pushdown', [[0, 35, 12], [1, '37,5', 10]]);
  await fill('ex-hammer', [[0, 20, 10]]);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('03-training-live');
  await page.getByTestId('finish').click();
  await page.getByTestId('confirm-finish').click();
  const cel = page.locator('.celebrate');
  await page.waitForTimeout(700);
  if (await cel.isVisible().catch(() => false)) {
    await page.waitForTimeout(1300);
    await shot('02-rang-aufstieg');
    await cel.getByRole('button', { name: 'Weiter' }).click();
  }
  await page.getByText('Starkes Training').waitFor();
  await page.getByRole('button', { name: 'Zum Ranking' }).click();
  await page.getByTestId('overall').waitFor();
  await shot('01-ranking');

  // Ernährung
  await page.getByTestId('tab-ernaehrung').click();
  await page.getByTestId('nutri-start').click();
  await page.getByTestId('goal-aufbauen').click();
  await page.getByTestId('wizard-next').click();
  await page.getByLabel('Größe', { exact: true }).fill('180');
  await page.getByLabel('Körperfettanteil').fill('14');
  for (let i = 0; i < 3; i++) await page.getByTestId('wizard-next').click();
  await shot('05-ziel');
  await page.getByTestId('wizard-finish').click();
  for (const [slot, q] of [['fruehstueck', 'haferflocken'], ['fruehstueck', 'skyr'], ['mittag', 'hähnchenbrust'], ['mittag', 'reis']]) {
    await page.getByTestId(`add-${slot}`).click();
    await page.getByTestId('food-search').fill(q);
    await page.locator('button[data-testid^="food-"]').nth(0).click();
    await page.getByTestId('amount-save').click();
    await page.waitForTimeout(350);
  }
  for (let i = 0; i < 5; i++) await page.getByTestId('water-add').click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator('.toast').waitFor({ state: 'detached', timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(2500);
  await shot('04-ernaehrung');
  await page.getByTestId('open-plan').click();
  await shot('06-wochenplan');
  await page.keyboard.press('Escape');
  await page.getByTestId('tab-training').click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('07-training-start');
} finally {
  await browser.close();
  server.close();
}
