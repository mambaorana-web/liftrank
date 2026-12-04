/**
 * Layout-Prüfung: Umschalter-Markierung sitzt exakt auf dem gewählten Wort, Zahlenfelder zeigen ganze Zahlen.
 * iPhone SE (320 px), iPhone 13 (390 px), Desktop. Aufruf: npm run build && node e2e/layout.mjs
 */
import { chromium, devices } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../scripts/serve.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const shots = join(root, 'e2e/shots');
mkdirSync(shots, { recursive: true });
const server = startServer(join(root, 'dist'), 5194);
const exe = process.env.CHROME_PATH || (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
const browser = await chromium.launch({ executablePath: exe });
let failed = false;
const check = (c, m) => {
  if (!c) failed = true;
  console.log((c ? '✓ ' : '✗ ') + m);
};

/** Alle sichtbaren Umschalter: Markierung vs. gewählter Knopf, und kein Text ragt aus seinem Knopf. */
const settle = (page) =>
  page.waitForFunction(() => [...document.querySelectorAll('.seg .thumb')].every((t) => t.getAnimations().length === 0), null, { timeout: 3000 }).then(() => page.waitForTimeout(50));
const segReport = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('.sheet .seg')].map((seg) => {
      const t = seg.querySelector('.thumb').getBoundingClientRect();
      const on = seg.querySelector('button.on') ?? seg.querySelector('button[aria-checked="true"]');
      const b = on.getBoundingClientRect();
      const overflow = [...seg.querySelectorAll('button')].filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent);
      return { label: on.textContent, dx: Math.abs(t.left - b.left), dw: Math.abs(t.width - b.width), overflow };
    }),
  );
/** Zahlenfelder: Text passt komplett ins Feld */
const numReport = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('.sheet .numfield')].map((f) => {
      const i = f.querySelector('input');
      const field = (f.closest('.field') ?? f).getBoundingClientRect();
      const parts = [...f.children].map((c) => c.getBoundingClientRect());
      // nichts ragt aus dem eigenen Feld, und Minus/Feld/Plus überlappen sich nicht
      const inside = parts.every((r) => r.left >= field.left - 1 && r.right <= field.right + 1);
      const noOverlap = parts.every((r, k) => k === 0 || r.left >= parts[k - 1].right - 0.5);
      return { label: i.getAttribute('aria-label'), value: i.value, fits: i.scrollWidth <= i.clientWidth + 1 && inside && noOverlap };
    }),
  );

async function run(name, opts) {
  console.log(`\n— ${name} —`);
  const ctx = await browser.newContext({ ...opts, locale: 'de-DE' });
  const page = await ctx.newPage();
  await page.goto('http://localhost:5194/');
  await page.getByTestId('onb-next').click();
  await page.locator('input[type=date]').fill('2009-05-01');
  await page.getByLabel('Körpergewicht').fill('72');
  await page.getByTestId('onb-next').click();
  await page.getByRole('button', { name: 'Stimmt alles' }).click();
  await page.getByTestId('onb-finish').click();
  await page.getByTestId('claim').click();
  await page.waitForTimeout(900);
  await page.keyboard.press('Escape');
  await page.getByTestId('tab-ernaehrung').click();
  await page.getByTestId('nutri-start').click();
  await page.getByTestId('goal-abnehmen').click();
  await page.getByTestId('wizard-next').click();
  await page.getByLabel('Größe', { exact: true }).fill('183');
  await page.getByLabel('Gewicht', { exact: true }).fill('104,5');
  await page.getByLabel('Körperfettanteil').fill('22,5');
  await page.getByLabel('Zielgewicht').fill('92,5');
  await page.waitForTimeout(300);
  await settle(page);
  const nums = await numReport(page);
  check(nums.length >= 4 && nums.every((n) => n.fits), `Zahlen passen ins Feld: ${nums.map((n) => `${n.label}=${n.value}${n.fits ? '' : ' ✗'}`).join(', ')}`);
  for (const s of await segReport(page)) check(s.dx < 1.5 && s.dw < 1.5 && !s.overflow.length, `Markierung auf „${s.label}“ (Abweichung ${s.dx.toFixed(1)}/${s.dw.toFixed(1)} px)${s.overflow.length ? ' – zu lang: ' + s.overflow : ''}`);
  await page.screenshot({ path: join(shots, `layout-${name}-1.png`) });
  await page.getByTestId('wizard-next').click();
  await page.getByTestId('wizard-next').click();
  for (const diet of ['Pescetarisch', 'Vegetarisch', 'Vegan', 'Alles', 'Vegetarisch']) {
    await page.getByRole('radio', { name: diet, exact: true }).click();
    await page.waitForTimeout(100);
    await settle(page); // Gleiten der Markierung abwarten
    const [s] = await segReport(page);
    check(s.label === diet && s.dx < 1.5 && s.dw < 1.5 && !s.overflow.length, `Ernährungsform „${diet}“: Markierung sitzt (Abweichung ${s.dx.toFixed(1)}/${s.dw.toFixed(1)} px)${s.overflow.length ? ' – zu lang: ' + s.overflow : ''}`);
  }
  await page.getByRole('radio', { name: '5', exact: true }).click();
  await page.waitForTimeout(100);
  await settle(page);
  const all = await segReport(page);
  check(all.every((s) => s.dx < 1.5 && s.dw < 1.5 && !s.overflow.length), `Mahlzeiten-Umschalter sitzt (${all.map((s) => s.label).join(', ')})`);
  await page.getByRole('radio', { name: 'Vegetarisch', exact: true }).click();
  await page.waitForTimeout(650);
  await page.screenshot({ path: join(shots, `layout-${name}-2.png`) });
  await ctx.close();
}

try {
  await run('iphone-se', { ...devices['iPhone SE'], viewport: { width: 320, height: 568 } });
  await run('iphone13', devices['iPhone 13']);
  await run('desktop', { viewport: { width: 1280, height: 860 } });
} catch (e) {
  failed = true;
  console.error(e);
} finally {
  await browser.close();
  server.close();
}
process.exit(failed ? 1 : 0);
