/**
 * Profilkarte & Cosmetics (2.8): Karte im Profil, Editor (kaufen, ausrüsten, Texte, Vitrine, eigenes Banner),
 * Shop-Reiter „Profil“, reduzierte Bewegung. iPhone-13- und Desktop-Viewport. Screenshots: e2e/shots/50-…png
 * Aufruf: npm run build && node e2e/social-card.mjs
 */
import { chromium } from 'playwright';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../scripts/serve.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const shots = join(root, 'e2e/shots');
mkdirSync(shots, { recursive: true });
const PORT = 5211;
const server = startServer(join(root, 'dist'), PORT);
const exe = process.env.CHROME_PATH || (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
const browser = await chromium.launch({ executablePath: exe });
let failed = false;
const check = (c, m) => {
  if (!c) failed = true;
  console.log((c ? '✓ ' : '✗ ') + m);
};

const SETS = [['ex-smith-incline', 150, 8], ['ex-lat', 120, 8], ['ex-fly', 145, 9], ['ex-hammer', 18, 10], ['ex-pushdown', 35, 10]];

/** Testbild 1600×900 (Verlauf + Kreise) als PNG-Datei */
async function makeImage(page, file) {
  const b64 = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 1600;
    c.height = 900;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 1600, 900);
    g.addColorStop(0, '#1b4f7a');
    g.addColorStop(1, '#7a1b4f');
    x.fillStyle = g;
    x.fillRect(0, 0, 1600, 900);
    x.fillStyle = 'rgba(255,220,150,.8)';
    for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(200 + i * 160, 450 + Math.sin(i) * 200, 60, 0, 7); x.fill(); }
    return c.toDataURL('image/png').split(',')[1];
  });
  writeFileSync(file, Buffer.from(b64, 'base64'));
}

async function setup(page, tag) {
  await page.goto(`http://localhost:${PORT}/`);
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
    id: 'w-sc', createdAt: t, updatedAt: t, deletedAt: null, name: 'Test', startedAt: t - 3600000, endedAt: t,
    exercises: SETS.map(([id, w, r], i) => ({ id: 'we' + i, exerciseId: id, sets: [{ id: 's' + i, type: 'work', weight: w, reps: r, done: true, doneAt: t - 1000 }] })),
  }];
  b.data.wallet.coins = 6000;
  const f = join(shots, `_social-${tag}.json`);
  writeFileSync(f, JSON.stringify(b));
  await page.locator('input[type=file][accept*="json"]').setInputFiles(f);
  await page.getByRole('button', { name: 'Ersetzen & importieren' }).click();
  await page.getByText('Backup wiederhergestellt').waitFor();
  await page.waitForTimeout(500);
}

const coins = async (page) => Number(((await page.getByTestId('coin-pill').first().getAttribute('aria-label')) ?? '').match(/^\d+/)?.[0] ?? NaN);

async function buyInEditor(page, kind, id) {
  await page.getByTestId(`pe-tab-${kind}`).click();
  await page.getByTestId(`pe-${kind}-${id}`).click();
  await page.getByTestId('pe-buy').click();
  await page.getByTestId('confirm-buy').click();
  await page.waitForTimeout(350);
  return (await page.getByTestId(`pe-${kind}-${id}`).innerText()).includes('Ausgerüstet');
}

async function run(viewport, tag) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, hasTouch: tag === 'iphone', acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await setup(page, tag);

  const card = page.getByTestId('profile-card');
  check(await card.isVisible(), `${tag}: Profilkarte oben im Profil`);
  await card.screenshot({ path: join(shots, `50-karte-start-${tag}.png`) });

  await page.getByTestId('open-profile-editor').click();
  await page.getByTestId('editor-preview').waitFor();
  const preview = page.getByTestId('editor-preview');

  if (tag === 'iphone') {
    // Galerie aller Cosmetics (Vorschau ausprobieren, kostenlos)
    for (const [kind, ids] of [
      ['banner', ['monaco', 'marmor', 'carbon', 'smaragd', 'nordlicht', 'goldfunken', 'neongym', 'sternennacht', 'lavastrom']],
      ['frame', ['kein', 'goldring', 'pulsring', 'orbit', 'flammenkranz', 'lorbeer', 'platinkranz', 'diamantfacette', 'drachenschwinge', 'serienglut']],
      ['effect', ['goldregen', 'funkenflug', 'nebel', 'sternschnuppen', 'konfettipuls']],
      ['nameStyle', ['elfenbein', 'gold', 'champagner', 'polarlicht', 'glut']],
    ]) {
      await page.getByTestId(`pe-tab-${kind}`).click();
      for (const id of ids) {
        await page.getByTestId(`pe-${kind}-${id}`).click();
        await page.waitForTimeout(kind === 'effect' ? 1300 : 250);
        await preview.locator('.pcard').screenshot({ path: join(shots, `50-${kind}-${id}.png`) });
      }
    }
    await page.getByTestId('pe-tab-banner').click();
    await page.getByTestId('pe-banner-monaco').click();
    await page.getByTestId('pe-tab-frame').click();
    await page.getByTestId('pe-frame-kein').click();
    await page.getByTestId('pe-tab-effect').click();
    await page.getByTestId('pe-effect-kein').click();
    await page.getByTestId('pe-tab-nameStyle').click();
    await page.getByTestId('pe-nameStyle-elfenbein').click();
    // Rang-Rahmen ist gesperrt und nicht kaufbar
    await page.getByTestId('pe-tab-frame').click();
    await page.getByTestId('pe-frame-drachenschwinge').click();
    check((await page.getByTestId('pe-buy').count()) === 0 && (await page.locator('.pe-actions').innerText()).includes('Legende'), `${tag}: Rang-Rahmen zeigt Bedingung statt Kaufen`);
    await page.getByTestId('pe-frame-kein').click();
  }

  const c0 = await coins(page);
  check(await buyInEditor(page, 'banner', 'nordlicht'), `${tag}: Banner „Nordlicht“ gekauft und ausgerüstet`);
  check(await buyInEditor(page, 'frame', 'orbit'), `${tag}: Rahmen „Orbit“ gekauft`);
  check(await buyInEditor(page, 'effect', 'goldregen'), `${tag}: Effekt „Goldregen“ gekauft`);
  check(await buyInEditor(page, 'nameStyle', 'polarlicht'), `${tag}: Namensstil „Polarlicht“ gekauft`);
  const c1 = await coins(page);
  check(c0 != null && c1 != null && c0 - c1 === 350 + 280 + 300 + 260, `${tag}: Coins abgebucht (${c0} → ${c1})`);

  await page.getByTestId('pe-tab-texts').click();
  await page.getByTestId('pe-name').fill('Noah');
  await page.getByTestId('pe-status').fill('Push-Day 💪');
  await page.getByTestId('pe-about').fill('Ziel: 100 kg Schrägbank an der Multipresse bis Sommer.');
  await page.getByTestId('pe-tab-showcase').click();
  await page.getByTestId('pe-show-ex-smith-incline').click();
  await page.getByTestId('pe-show-ex-lat').click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(shots, `50-editor-${tag}.png`) });
  await page.getByTestId('pe-save').click();
  await page.waitForTimeout(600);

  const name = await card.getByTestId('pc-name').innerText();
  check(name === 'Noah', `${tag}: Name auf der Karte (${name})`);
  check((await card.getByTestId('pc-status').innerText()).includes('Push-Day'), `${tag}: Status auf der Karte`);
  check((await card.getByTestId('pc-about').innerText()).includes('100 kg'), `${tag}: Über mich auf der Karte`);
  check((await card.getByTestId('pc-showcase').locator('.pc-show-item').count()) === 2, `${tag}: Vitrine mit 2 Übungen`);
  check((await card.locator('[data-banner="nordlicht"]').count()) === 1, `${tag}: Banner ausgerüstet`);
  check((await card.locator('[data-frame="orbit"]').count()) === 1, `${tag}: Rahmen ausgerüstet`);
  check((await card.locator('.fx-goldregen').count()) === 1, `${tag}: Effekt ausgerüstet`);
  check((await card.locator('.ns-polarlicht').count()) === 1, `${tag}: Namensstil ausgerüstet`);
  await page.waitForTimeout(1200);
  await card.screenshot({ path: join(shots, `50-karte-fertig-${tag}.png`) });

  // Profilbild ändern geht weiter über den Avatar
  await card.getByTestId('avatar').click();
  check(await page.getByTestId('avatar-menu').isVisible(), `${tag}: Avatar öffnet weiterhin „Profilbild“`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // Eigenes Banner-Bild
  const img = join(shots, '_banner-src.png');
  await makeImage(page, img);
  await page.getByTestId('open-profile-editor').click();
  await page.getByTestId('banner-own').click();
  await page.getByTestId('banner-library').setInputFiles(img);
  await page.getByTestId('banner-crop').waitFor();
  await page.screenshot({ path: join(shots, `50-banner-zuschnitt-${tag}.png`) });
  await page.getByTestId('banner-crop-save').click();
  await page.waitForTimeout(300);
  await page.getByTestId('pe-save').click();
  await page.waitForTimeout(500);
  const custom = card.locator('[data-banner="custom"] img');
  check((await custom.count()) === 1, `${tag}: eigenes Banner-Bild auf der Karte`);
  const dims = await custom.evaluate((el) => new Promise((r) => { const i = new Image(); i.onload = () => r([i.width, i.height]); i.src = el.src; }));
  check(dims[0] === 1280 && dims[1] === 512, `${tag}: Banner-Bild 5:2 (${dims.join('×')})`);

  // Abzeichen antippen
  const badges = card.getByTestId('pc-badges').locator('.pc-badge');
  if ((await badges.count()) > 0) {
    await badges.first().click();
    check(await page.getByTestId('badge-detail').isVisible(), `${tag}: Abzeichen zeigt Name, Bedingung und Datum`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }

  // Shop-Reiter „Profil“
  await page.getByTestId('open-shop').click();
  await page.locator('.sheet').getByRole('radio', { name: 'Profil', exact: true }).click();
  await page.getByTestId('shop-profile').waitFor();
  await page.screenshot({ path: join(shots, `50-shop-profil-${tag}.png`) });
  const before = Number(await page.getByTestId('shop-balance').innerText());
  await page.getByTestId('buy-banner-lavastrom').scrollIntoViewIfNeeded();
  await page.getByTestId('buy-banner-lavastrom').click();
  await page.getByTestId('confirm-buy').click();
  await page.waitForTimeout(400);
  const after = Number(await page.getByTestId('shop-balance').innerText());
  check(before - after === 480, `${tag}: Shop kauft Banner „Lavastrom“ (${before} → ${after})`);
  check((await page.getByTestId('equip-banner-lavastrom').innerText()) === 'Ausgerüstet', `${tag}: gekauftes Banner sofort ausgerüstet`);
  await page.getByTestId('equip-frame-kein').scrollIntoViewIfNeeded();
  await page.getByTestId('equip-frame-kein').click();
  await page.waitForTimeout(200);
  check((await page.getByTestId('equip-frame-kein').innerText()) === 'Ausgerüstet', `${tag}: Shop rüstet Gekauftes/Gratis aus`);
  await page.keyboard.press('Escape');

  check(errors.length === 0, `${tag}: keine Konsolenfehler${errors.length ? ' – ' + errors.slice(0, 3).join(' | ') : ''}`);
  await ctx.close();
}

async function reducedMotion() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce', acceptDownloads: true });
  const page = await ctx.newPage();
  await setup(page, 'rm');
  await page.getByTestId('open-profile-editor').click();
  await page.getByTestId('pe-tab-banner').click();
  await page.getByTestId('pe-banner-goldfunken').click();
  await page.getByTestId('pe-tab-frame').click();
  await page.getByTestId('pe-frame-orbit').click();
  await page.getByTestId('pe-tab-effect').click();
  await page.getByTestId('pe-effect-funkenflug').click();
  await page.waitForTimeout(300);
  const anim = await page.getByTestId('editor-preview').evaluate((el) =>
    [...el.querySelectorAll('.sc-rise, .sc-spin, .sc-effect i, .sc-name')].map((n) => getComputedStyle(n).animationName).filter((a) => a && a !== 'none'),
  );
  check(anim.length === 0, `Bewegung reduzieren: keine Animationen (${anim.length} laufend)`);
  await ctx.close();
}

try {
  await run({ width: 390, height: 844 }, 'iphone');
  await run({ width: 1280, height: 860 }, 'desktop');
  await reducedMotion();
} catch (e) {
  failed = true;
  console.error(e);
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? '\nFEHLER' : '\nAlles ok');
process.exit(failed ? 1 : 0);
