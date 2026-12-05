/**
 * Monatsrückblick + Gym-Musik: Backup mit Trainings, Coins und zwei Fotos im Vormonat importieren, Rückblick öffnen,
 * alle Seiten durchtippen (Zahlen gegen die Testdaten), Musik-Knopf, Teilen-Bild 1080 × 1920, Gym-Musik-Link.
 * Läuft gegen einen eigenen Test-Build (e2e/recap-harness.tsx), damit nichts in App.tsx eingebaut sein muss.
 * Aufruf: npm run build && node e2e/recap.mjs
 */
import { chromium } from 'playwright';
import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../scripts/serve.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const shots = join(root, 'e2e/shots');
mkdirSync(shots, { recursive: true });

// --- Test-Build: dist kopieren, Harness bündeln, index.html umbiegen
const out = join(root, '.e2e-recap');
rmSync(out, { recursive: true, force: true });
cpSync(join(root, 'dist'), out, { recursive: true });
rmSync(join(out, 'sw.js'), { force: true });
await build({
  entryPoints: [join(root, 'e2e/recap-harness.tsx')],
  bundle: true,
  format: 'esm',
  jsx: 'automatic',
  target: ['es2020'],
  outdir: join(out, 'harness'),
  loader: { '.json': 'json' },
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'warning',
  plugins: [{ name: 'cap', setup(b) { b.onResolve({ filter: /^liftrank:capacitor$/ }, () => ({ path: 'c', namespace: 'lr' })); b.onLoad({ filter: /.*/, namespace: 'lr' }, () => ({ contents: 'export {};', loader: 'js' })); } }],
});
const files = readdirSync(join(out, 'harness'));
const js = files.find((f) => f.endsWith('.js'));
const css = files.find((f) => f.endsWith('.css'));
let html = readFileSync(join(out, 'index.html'), 'utf8');
html = html.replace(/<link rel="stylesheet" href="\.\/assets\/[^"]+">/, `<link rel="stylesheet" href="./harness/${css}">`).replace(/<script type="module" src="\.\/assets\/[^"]+"><\/script>/, `<script type="module" src="./harness/${js}"></script>`);
writeFileSync(join(out, 'index.html'), html);

const server = startServer(out, 5207);
const exe = process.env.CHROME_PATH || (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
const browser = await chromium.launch({ executablePath: exe, args: ['--autoplay-policy=no-user-gesture-required'] });
let failed = false;
const check = (c, m) => {
  if (!c) failed = true;
  console.log((c ? '✓ ' : '✗ ') + m);
};

// Vormonat relativ zu heute
const now = new Date();
const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
const MONTH = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
const MONTH_NAME = prev.toLocaleDateString('de-DE', { month: 'long' });
const at = (day, h = 17) => new Date(prev.getFullYear(), prev.getMonth(), day, h).getTime();
const before = (day) => new Date(prev.getFullYear(), prev.getMonth() - 1, day, 17).getTime();
let k = 0;
const w = (start, items, minutes = 55) => ({
  id: 'w' + k++, name: 'Oberkörper', createdAt: start, updatedAt: start, deletedAt: null, startedAt: start, endedAt: start + minutes * 60000,
  exercises: items.map(([ex, sets]) => ({ id: 'we' + k++, exerciseId: ex, sets: sets.map(([wt, r, type = 'work']) => ({ id: 's' + k++, type, weight: wt, reps: r, done: true, doneAt: start + 60000 })) })),
});
const WORKOUTS = [
  w(before(20), [['ex-lat', [[55, 8]]], ['ex-smith-incline', [[60, 8]]]]),
  w(at(3), [['ex-lat', [[30, 10, 'warmup'], [60, 8], [60, 8]]], ['ex-pushdown', [[25, 12]]]], 50),
  w(at(5), [['ex-lat', [[62.5, 8]]], ['ex-smith-incline', [[70, 8], [70, 7]]]], 60),
  w(at(6), [['ex-pushdown', [[27.5, 10]]]], 40),
  w(at(18), [['ex-lat', [[67.5, 8]]], ['ex-smith-incline', [[80, 8]]]], 45),
];
// erwartete Zahlen (ohne Aufwärmsatz, nur Vormonat)
const exp = { workouts: 4, sets: 9, volume: Math.round(60 * 8 * 2 + 25 * 12 + 62.5 * 8 + 70 * 15 + 27.5 * 10 + 67.5 * 8 + 80 * 8) };

const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, acceptDownloads: true, serviceWorkers: 'block', locale: 'de-DE' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('http://localhost:5207/');
  await page.getByTestId('onb-next').click();
  await page.locator('input[type=date]').fill('2009-05-01');
  await page.getByLabel('Körpergewicht').fill('72');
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
  b.data.workouts = WORKOUTS;
  b.data.wallet = { ...(b.data.wallet ?? {}), history: [{ at: at(4, 9), amount: 10, reason: 'Tagesbelohnung' }, { at: at(19, 9), amount: 5, reason: 'Fortschrittsfoto' }, { at: at(20, 9), amount: -60, reason: 'Kauf' }] };
  // zwei Fotos (Testbilder aus dem Canvas)
  const jpeg = async (hue) => page.evaluate((h) => {
    const c = document.createElement('canvas');
    c.width = 300; c.height = 400;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 400);
    gr.addColorStop(0, `hsl(${h},50%,55%)`); gr.addColorStop(1, `hsl(${h + 40},40%,25%)`);
    g.fillStyle = gr; g.fillRect(0, 0, 300, 400);
    g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(150, 120, 46, 56, 0, 0, Math.PI * 2); g.fill();
    g.fillRect(90, 190, 120, 170);
    return c.toDataURL('image/jpeg', 0.8).split(',')[1];
  }, hue);
  const day = (d) => `${MONTH}-${String(d).padStart(2, '0')}`;
  const ph = (id, d) => ({ id, date: day(d), takenAt: at(d, 19), pose: 'vorne', width: 300, height: 400, favorite: false, createdAt: at(d, 19), updatedAt: at(d, 19), deletedAt: null });
  b.data.photos = [ph('p-a', 2), ph('p-b', 19)];
  b.data.photoBlobs = [{ id: 'p-a', full: await jpeg(210) }, { id: 'p-b', full: await jpeg(30) }];
  b.data.photoSettings = { ...(b.data.photoSettings ?? {}), lock: true };
  const f = join(shots, '_recap-backup.json');
  writeFileSync(f, JSON.stringify(b));
  await page.locator('input[type=file][accept*="json"]').setInputFiles(f);
  await page.getByRole('button', { name: 'Ersetzen & importieren' }).click();
  await page.getByText('Backup wiederhergestellt').waitFor();
  await page.waitForTimeout(500);

  // Einstiegskarte (nur am 1.–14.) – sonst über das Ereignis öffnen
  if (now.getDate() <= 14) {
    await page.evaluate(() => (document.getElementById('harness-tools').style.display = 'block'));
    const card = page.getByTestId('recap-card');
    check(await card.isVisible() && (await card.innerText()).includes(MONTH_NAME), `Startseiten-Karte „Dein ${MONTH_NAME} ist da“`);
    await card.click();
    await page.evaluate(() => (document.getElementById('harness-tools').style.display = 'none'));
  } else {
    await page.evaluate((m) => window.dispatchEvent(new CustomEvent('liftrank:recap', { detail: { month: m } })), MONTH);
  }
  const recap = page.getByTestId('recap');
  await recap.waitFor();
  await page.waitForTimeout(1600);
  const seen = [];
  const texts = {};
  for (let i = 0; i < 16; i++) {
    const id = await recap.getAttribute('data-page');
    if (seen.includes(id)) {
      // Foto-Seite: erstes Tippen deckt die Bilder auf, das zweite blättert weiter
      await page.mouse.click(330, 450);
      await page.waitForTimeout(350);
      continue;
    }
    seen.push(id);
    await page.waitForTimeout(id === 'intro' ? 300 : 1500);
    texts[id] = await recap.locator('.recap-stage').innerText();
    await page.screenshot({ path: join(shots, `40-rueckblick-${String(i + 1).padStart(2, '0')}-${id}.png`) });
    if (id === 'summary') break;
    await page.mouse.click(330, 450);
    await page.waitForTimeout(350);
  }
  console.log('  Seiten:', seen.join(' → '));
  if (process.env.DEBUG) console.log(texts);
  check(seen.length >= 7 && seen[0] === 'intro' && seen.at(-1) === 'summary', `${seen.length} Seiten, von Intro bis Zusammenfassung`);
  const num = (s) => Number(String(s).replace(/\./g, '').replace(',', '.'));
  check(num((texts.trainings ?? '').match(/[\d.]+/)?.[0]) === exp.workouts, `Trainings: ${exp.workouts}`);
  check(num((texts.volume ?? '').match(/[\d.]+/)?.[0]) === exp.volume && /Arbeitssätze/.test(texts.volume) && texts.volume.includes(String(exp.sets)), `Kilo bewegt: ${exp.volume} (ohne Aufwärmsatz), ${exp.sets} Arbeitssätze`);
  check(/Latzug|Schrägbank/.test(texts.favorite ?? ''), 'Lieblingsübung');
  check(/\+/.test(texts.improvement ?? '') && /kg/.test(texts.improvement ?? ''), 'Stärkste Verbesserung in kg');
  check(!!texts.rankups || !!texts.top, 'Rang-Seite');
  check(/Tippen zum Anzeigen/.test(texts.photos ?? ''), 'Fotos sind verdeckt (Galerie-Sperre an)');
  check(/15/.test(texts.extras ?? ''), 'Coins im Monat: 15 (Ausgaben zählen nicht)');

  // Zurück tippen
  await page.mouse.click(40, 450);
  await page.waitForTimeout(300);
  check((await recap.getAttribute('data-page')) !== 'summary', 'Links tippen blättert zurück');
  await page.mouse.click(330, 450);
  await page.waitForTimeout(300);

  // Festhalten pausiert
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(200);
  const pBefore = await recap.getAttribute('data-page');
  await page.mouse.move(200, 450);
  await page.mouse.down();
  await page.waitForTimeout(6800);
  check((await recap.getAttribute('data-page')) === pBefore, 'Gedrückt halten hält die Geschichte an');
  await page.mouse.up();
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(400);

  // Musik
  const music1 = await recap.getAttribute('data-music');
  await page.getByTestId('recap-music').click();
  await page.waitForTimeout(300);
  const music2 = await recap.getAttribute('data-music');
  await page.getByTestId('recap-music').click();
  await page.waitForTimeout(300);
  const music3 = await recap.getAttribute('data-music');
  check(music1 === 'on' && music2 === 'off' && music3 === 'on', `Musik-Knopf schaltet um (${music1} → ${music2} → ${music3})`);

  // Teilen
  const [share] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), page.getByTestId('recap-share').click()]);
  const png = join(shots, '41-rueckblick-teilen.png');
  await share.saveAs(png);
  const buf = readFileSync(png);
  check(buf.readUInt32BE(16) === 1080 && buf.readUInt32BE(20) === 1920, `Teilen-Bild 1080 × 1920 (${Math.round(buf.length / 1024)} KB)`);

  // Schließen per Wischen nach unten
  await page.mouse.move(200, 300);
  await page.mouse.down();
  await page.mouse.move(200, 520, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  check((await recap.count()) === 0, 'Nach unten wischen schließt den Rückblick');

  // Laufender Monat „bisher“ ohne Daten → freundliche Meldung
  const curMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  await page.evaluate((m) => window.dispatchEvent(new CustomEvent('liftrank:recap', { detail: { month: m } })), curMonth);
  await page.waitForTimeout(400);
  const curText = await page.getByRole('dialog', { name: /Monatsrückblick/ }).innerText();
  check(/Noch kein Rückblick|bisher/.test(curText), 'Laufender Monat: „bisher“ oder leere Meldung');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);

  // Gym-Musik: Link speichern, Normalisierung, Öffnen im Browser (neuer Tab)
  await page.evaluate(() => (document.getElementById('harness-tools').style.display = 'block'));
  await ctx.route('https://music.youtube.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>YT Music (Test)</title>' }));
  await page.getByTestId('gym-music').click();
  await page.getByTestId('music-link').fill('Hör mal: https://youtube.com/playlist?list=PLabc123XYZ&si=TRACK');
  const [popup] = await Promise.all([ctx.waitForEvent('page', { timeout: 5000 }).catch(() => null), page.getByTestId('music-save').click()]);
  const stored = await page.evaluate(() => new Promise((res) => {
    const r = indexedDB.open('liftrank');
    r.onsuccess = () => { const t = r.result.transaction('profile').objectStore('profile').getAll(); t.onsuccess = () => res(t.result[0]?.musicPlaylistUrl); };
  }));
  check(stored === 'https://music.youtube.com/playlist?list=PLabc123XYZ', `Playlist-Link bereinigt gespeichert (${stored})`);
  if (popup) await popup.waitForLoadState().catch(() => undefined);
  check(!!popup && popup.url().startsWith('https://music.youtube.com/playlist?list=PLabc123XYZ'), 'Gym-Musik öffnet YouTube Music (im Browser: neuer Tab)');
  if (popup) await popup.close();
  await page.screenshot({ path: join(shots, '42-gym-musik.png') });

  const real = errors.filter((e) => !/net::ERR|Failed to load resource|music\.youtube\.com/.test(e));
  check(real.length === 0, `Keine Laufzeitfehler${real.length ? ': ' + real.join(' | ') : ''}`);
  await ctx.close();
} finally {
  await browser.close();
  server.close();
  rmSync(out, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
