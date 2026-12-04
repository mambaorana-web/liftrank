/**
 * E2E Barcode: echte Chrome-Kamera-Pipeline mit künstlichem Kamerabild (Y4M-Video) und Foto-Upload.
 * Chrome unter Linux hat keinen BarcodeDetector → hier läuft der eigene Leser, genau wie auf dem iPhone.
 * Open Food Facts wird gemockt (kein Netz nötig).
 * Aufruf: npm run build && npx tsx e2e/barcode.mjs
 */
import { chromium, devices } from 'playwright';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { startServer } from '../scripts/serve.mjs';
import { encodeModules } from '../src/nutrition/barcode.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const shots = join(root, 'e2e/shots');
mkdirSync(shots, { recursive: true });
const CODE = '4008400401621';

/** Kamerabild: Etikett mit Barcode, leicht gedreht, auf unruhigem Hintergrund, mit Rauschen. */
function scene(W, H, deg = 3, mw = 4) {
  const mods = encodeModules(CODE);
  const img = new Uint8ClampedArray(W * H);
  const a = (deg * Math.PI) / 180;
  const bw = mods.length * mw;
  const bh = bw * 0.5;
  let seed = 9;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const dx = x - W / 2;
      const dy = y - H / 2;
      const u = dx * Math.cos(a) + dy * Math.sin(a) + bw / 2;
      const v = -dx * Math.sin(a) + dy * Math.cos(a) + bh / 2;
      let val = 120 + 40 * Math.sin(x / 70) * Math.cos(y / 50);
      if (v >= -25 && v <= bh + 40 && u >= -14 * mw && u <= bw + 14 * mw) val = 228;
      if (v >= 0 && v <= bh && u >= 0 && u < bw && mods[Math.floor(u / mw)]) val = 40;
      img[y * W + x] = Math.max(0, Math.min(255, val + (rand() - 0.5) * 24));
    }
  return img;
}

// Y4M (Graustufen in 4:2:0) für die künstliche Kamera
const W = 1280;
const H = 720;
const y = scene(W, H);
const uv = Buffer.alloc((W / 2) * (H / 2), 128);
const frames = [Buffer.from(`YUV4MPEG2 W${W} H${H} F15:1 Ip A1:1 C420jpeg\n`)];
for (let f = 0; f < 10; f++) frames.push(Buffer.from('FRAME\n'), Buffer.from(y), uv, uv);
const y4m = '/tmp/liftrank-barcode.y4m';
writeFileSync(y4m, Buffer.concat(frames));
// Foto für den Upload-Weg (größer, stärker gedreht)
const PW = 1600;
const PH = 1200;
const png = '/tmp/liftrank-barcode.png';
await sharp(Buffer.from(scene(PW, PH, -5, 5)), { raw: { width: PW, height: PH, channels: 1 } }).png().toFile(png);

const server = startServer(join(root, 'dist'), 5197);
const exe = process.env.CHROME_PATH || (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
const browser = await chromium.launch({ executablePath: exe, args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${y4m}`] });
let failed = false;
const errors = [];
const check = (c, m) => {
  if (!c) failed = true;
  console.log((c ? '✓ ' : '✗ ') + m);
};

try {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'de-DE', permissions: ['camera'] });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/world.openfoodfacts.org/**', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ status: 1, product: { code: CODE, product_name_de: 'Testriegel Schoko', brands: 'Testmarke', quantity: '50 g', serving_quantity: 50, nutriments: { 'energy-kcal_100g': 420, proteins_100g: 30, carbohydrates_100g: 40, fat_100g: 14, fiber_100g: 5 } } }),
    }),
  );
  await page.goto('http://localhost:5197/');
  check(await page.evaluate(() => !('BarcodeDetector' in window)), 'Browser ohne BarcodeDetector (wie Safari) – eigener Leser wird getestet');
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
  await page.getByTestId('goal-aufbauen').click();
  await page.getByTestId('wizard-next').click();
  await page.getByLabel('Größe', { exact: true }).fill('180');
  for (let i = 0; i < 3; i++) await page.getByTestId('wizard-next').click();
  await page.getByTestId('wizard-finish').click();

  // Live-Kamera
  await page.getByTestId('add-snack').click();
  await page.getByTestId('barcode-mode').click();
  await page.getByTestId('scan-start').click();
  await page.getByTestId('scan-view').waitFor();
  await page.waitForTimeout(700);
  await page.screenshot({ path: join(shots, 'barcode-01-kamera.png') });
  const t0 = Date.now();
  await page.getByText('Testriegel Schoko').first().waitFor({ timeout: 8000 });
  check(true, `Kamera: ${CODE} erkannt und Produkt geladen (${Date.now() - t0} ms)`);
  await page.screenshot({ path: join(shots, 'barcode-02-produkt.png') });
  await page.getByTestId('amount-save').click();
  await page.waitForTimeout(1500);
  const sumText = await page.getByTestId('nutri-summary').innerText();
  check(/Gegessen\s*210/.test(sumText), `Riegel (50 g = 210 kcal) eingetragen (${sumText.match(/Gegessen\s*\S+/)?.[0]})`);

  // Foto
  await page.getByTestId('add-abend').click();
  await page.getByTestId('barcode-mode').click();
  await page.getByTestId('scan-file').setInputFiles(png);
  await page.getByText('Testriegel Schoko').first().waitFor({ timeout: 8000 });
  check(true, 'Foto: Barcode erkannt (gedreht, Rauschen)');
  await ctx.close();
} catch (e) {
  failed = true;
  console.error(e);
} finally {
  await browser.close();
  server.close();
}
check(errors.length === 0, `Keine Seitenfehler${errors.length ? ': ' + errors.join(' | ') : ''}`);
process.exit(failed ? 1 : 0);
