/**
 * E2E 2.0: Ernährungs-Assistent → 3 Lebensmittel loggen → Plan → Mahlzeit aus Plan eintragen → Einkaufsliste
 * und Trainings-Coach (Progressions-Vorschlag, Scheibenrechner, Muskel-Woche). iPhone- und Desktop-Viewport.
 * Aufruf: npm run build && node e2e/nutrition.mjs
 */
import { chromium, devices } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../scripts/serve.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const shots = join(root, 'e2e/shots');
mkdirSync(shots, { recursive: true });
const server = startServer(join(root, 'dist'), 5198);
const URL_ = 'http://localhost:5198/';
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

async function run(name, ctxOpts) {
  console.log(`\n— ${name} —`);
  const ctx = await browser.newContext({ ...ctxOpts, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
  const shot = (n) => page.screenshot({ path: join(shots, `${name}-n${n}.png`) });
  await page.goto(URL_);

  // Onboarding (kurz)
  await page.getByTestId('onb-next').click();
  await page.locator('input[type=date]').fill('2009-05-01');
  await page.getByLabel('Körpergewicht').fill('72');
  await page.getByTestId('onb-next').click();
  await page.getByRole('button', { name: 'Stimmt alles' }).click();
  await page.getByTestId('onb-finish').click();
  await page.getByTestId('daily-reward').waitFor();
  await page.getByTestId('claim').click();
  await page.waitForTimeout(900);
  await page.keyboard.press('Escape');

  // ---------- Ernährung
  await page.getByTestId('tab-ernaehrung').click();
  await page.getByTestId('nutri-start').click();
  await page.getByTestId('goal-aufbauen').click();
  await page.getByTestId('wizard-next').click();
  await page.getByLabel('Größe', { exact: true }).fill('180');
  await page.getByLabel('Körperfettanteil').fill('14');
  await shot('01-wizard');
  await page.getByTestId('wizard-next').click();
  await page.getByTestId('wizard-next').click();
  await page.getByTestId('wizard-next').click();
  const res = await page.getByTestId('wizard-result').innerText();
  const kcal = Number((res.match(/(\d[\d.]*)\s*kcal/) ?? [])[1]?.replace('.', ''));
  check(kcal > 2500 && kcal < 3800, `Tagesziel plausibel für 17 J., 180 cm, 72 kg, Aufbau (${kcal} kcal)`);
  check(/IOM/.test(res), 'Jugend-Formel (IOM) wird verwendet');
  await shot('02-wizard-ergebnis');
  await page.getByTestId('wizard-finish').click();
  await page.getByTestId('nutri-summary').waitFor();

  const logFood = async (slot, query) => {
    await page.getByTestId(`add-${slot}`).click();
    await page.getByTestId('food-search').fill(query);
    await page.locator('button[data-testid^="food-"]').nth(0).click();
    await page.getByTestId('amount-save').click();
    await page.waitForTimeout(350);
  };
  await logFood('fruehstueck', 'haferflocken');
  await logFood('fruehstueck', 'skyr');
  await logFood('mittag', 'hähnchenbrust');
  const sum = await page.getByTestId('nutri-summary').innerText();
  const eaten = Number((sum.match(/Gegessen\s*([\d.]+)/) ?? [])[1]?.replace('.', ''));
  check(eaten > 150, `3 Lebensmittel eingetragen, Summe ${eaten} kcal`);
  // Mahlzeit speichern → gestern per Tipp eintragen → heute „Wie gestern“
  await page.getByTestId('save-meal-fruehstueck').click();
  await page.getByTestId('meal-name').fill('Hafer-Skyr');
  await page.getByTestId('meal-save').click();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'Vorheriger Tag' }).click();
  await page.getByTestId('add-mittag').click();
  await page.locator('.sheet .seg button, .sheet [role=tab], .sheet button', { hasText: /^Mahlzeiten$/ }).first().click();
  await page.locator('[data-testid^="meal-"]').filter({ hasText: 'Hafer-Skyr' }).first().click();
  await page.waitForTimeout(400);
  const yCard = await page.locator('.section-title', { hasText: 'Mittagessen' }).first().locator('xpath=following-sibling::div[1]').innerText();
  check(/Haferflocken/.test(yCard) && /Skyr/.test(yCard), 'Gespeicherte Mahlzeit mit einem Tipp eingetragen (gestern, Mittagessen)');
  await page.getByRole('button', { name: 'Zu heute' }).click();
  await page.getByTestId('add-mittag').click();
  await page.getByTestId('like-yesterday').waitFor({ timeout: 3000 });
  await shot('03b-wie-gestern');
  await page.getByTestId('like-yesterday').click();
  await page.waitForTimeout(400);
  const tCard = await page.locator('.section-title', { hasText: 'Mittagessen' }).first().locator('xpath=following-sibling::div[1]').innerText();
  check(/Skyr/.test(tCard), '„Wie gestern“ übernimmt das Mittagessen von gestern');
  // Tippfehler-tolerante Suche
  await page.getByTestId('add-snack').click();
  await page.waitForTimeout(600);
  const sheetH = () => page.locator('.sheet').evaluate((el) => Math.round(el.getBoundingClientRect().height));
  const h0 = await sheetH();
  await page.getByTestId('food-search').fill('lachs ge');
  await page.waitForTimeout(200);
  const h1 = await sheetH();
  check(h0 === h1 && h0 > 400, `Suchblatt bleibt gleich groß bei wenigen Treffern (${h0} → ${h1} px)`);
  await page.getByTestId('food-search').fill('banan');
  check(await page.locator('button[data-testid^="food-"]').filter({ hasText: /Banane/ }).first().isVisible(), 'Suche findet „Banane“ aus „banan“');
  await page.getByTestId('food-search').fill('hänchen');
  check(await page.locator('button[data-testid^="food-"]').filter({ hasText: /Hähnchen/ }).first().isVisible(), 'Suche verzeiht Tippfehler („hänchen“)');
  await shot('03-suche');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.getByTestId('water-add').click();
  await shot('04-tag');

  // Plan
  const planToday = page.getByTestId('plan-today');
  await planToday.waitFor({ timeout: 8000 });
  const before = eaten;
  await planToday.getByTestId('plan-log').first().click();
  await page.waitForTimeout(400);
  const sum2 = await page.getByTestId('nutri-summary').innerText();
  const eaten2 = Number((sum2.match(/Gegessen\s*([\d.]+)/) ?? [])[1]?.replace('.', ''));
  check(eaten2 > before, `Mahlzeit aus dem Plan eingetragen (${before} → ${eaten2} kcal)`);
  await page.getByTestId('open-plan').click();
  await page.waitForTimeout(400);
  await shot('05-wochenplan');
  const planText = await page.locator('.sheet').last().innerText();
  const m = planText.match(/Ziel ([\d.]+) kcal[\s\S]*?([\d.]+) kcal · /);
  if (m) {
    const t = Number(m[1].replace('.', ''));
    const p = Number(m[2].replace('.', ''));
    check(Math.abs(p - t) / t < 0.08, `Plan trifft das Tagesziel (${p} von ${t} kcal)`);
  } else check(false, 'Plan zeigt Ziel und Summe');
  await page.getByRole('radio', { name: 'Einkaufsliste' }).or(page.getByRole('button', { name: 'Einkaufsliste' })).first().click();
  await page.waitForTimeout(300);
  check((await page.getByRole('checkbox').count()) >= 8, `Einkaufsliste hat Einträge (${await page.getByRole('checkbox').count()})`);
  await shot('06-einkauf');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await shot('07-wochenbericht');

  // ---------- Training: Coach & Scheibenrechner
  await page.getByTestId('tab-training').click();
  const startT = async () => {
    await page.getByTestId('start-template').click();
    await page.getByTestId('finish').waitFor();
  };
  await startT();
  const card = page.getByTestId('ex-ex-smith-incline');
  const W = card.getByLabel('Gewicht', { exact: true });
  const R = card.getByLabel('Wiederholungen', { exact: true });
  const C = card.getByTestId('check');
  const n = await W.count();
  for (let i = 0; i < n; i++) {
    await W.nth(i).fill(i < 2 ? '30' : '60');
    await R.nth(i).fill(i < 2 ? '8' : '10');
    await C.nth(i).click();
  }
  await page.getByTestId('finish').click();
  await page.getByTestId('confirm-finish').click();
  const cel = page.locator('.celebrate');
  await page.waitForTimeout(600);
  if (await cel.isVisible().catch(() => false)) {
    await page.waitForTimeout(1500);
    await cel.getByRole('button', { name: 'Weiter' }).click();
  }
  await page.getByText('Starkes Training').waitFor();
  const summaryText = await page.locator('body').innerText();
  check(/\+\d+ Coins/.test(summaryText), `Coins fürs Training gutgeschrieben (${(summaryText.match(/\+\d+ Coins/) ?? ['–'])[0]})`);
  await shot('08a-zusammenfassung');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  await page.getByTestId('tab-training').click();
  await page.waitForTimeout(300);
  check(await page.getByTestId('muscle-week').isVisible(), 'Muskel-Woche erscheint auf der Startseite');
  await page.getByTestId('muscle-week').scrollIntoViewIfNeeded();
  await shot('08-muskelwoche');
  await startT();
  const coach = page.getByTestId('ex-ex-smith-incline').getByTestId('coach');
  check(await coach.isVisible(), 'Progressions-Vorschlag erscheint');
  check(/62,5 kg × 6/.test(await coach.innerText()), `Doppelte Progression: 60×10 → 62,5×6 (${(await coach.innerText()).split('\n')[0]})`);
  await coach.getByRole('button', { name: 'Übernehmen' }).click();
  await page.getByTestId('ex-ex-smith-incline').getByRole('button', { name: 'Übungsmenü' }).click();
  await page.getByTestId('plate-calc').click();
  await page.waitForTimeout(300);
  const pt = await page.locator('.sheet').last().innerText();
  check(/25 \+ 5 \+ 1,25/.test(pt), 'Scheibenrechner: 62,5 kg → 25 + 5 + 1,25 je Seite');
  await shot('09-scheiben');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.getByTestId('tab-ernaehrung').click();
  const dt = await page.getByTestId('day-type').innerText();
  check(/Trainingstag \(\+\d+\)/.test(dt), `Nach dem Training gilt das Trainingstag-Ziel (${dt})`);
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
