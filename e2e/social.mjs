/**
 * Freunde & Vergleich (LiftRank 2.8): zwei Profile (A „Noah“, B „Ben“) mit eigenen Trainings.
 * A teilt seine Karte → B fügt den Code ein → Freundesprofil → Vergleich (Zahlen gegen den Code und die Testdaten),
 * eigener Code wird abgelehnt, kaputter Code meldet Fehler, neuer Code von A aktualisiert, Freund entfernen.
 * Läuft gegen einen eigenen Test-Build (e2e/social-harness.tsx), damit nichts in App.tsx eingebaut sein muss.
 * Aufruf: npm run build && node e2e/social.mjs
 */
import { chromium } from 'playwright';
import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';
import { startServer } from '../scripts/serve.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const shots = join(root, 'e2e/shots');
mkdirSync(shots, { recursive: true });
const PORT = 5213;

// --- Test-Build: dist kopieren, Harness bündeln, index.html umbiegen
const out = join(root, '.e2e-social');
rmSync(out, { recursive: true, force: true });
cpSync(join(root, 'dist'), out, { recursive: true });
rmSync(join(out, 'sw.js'), { force: true });
await build({
  entryPoints: [join(root, 'e2e/social-harness.tsx')],
  bundle: true,
  format: 'esm',
  jsx: 'automatic',
  target: ['es2020'],
  outdir: join(out, 'harness'),
  loader: { '.json': 'json' },
  define: { 'process.env.NODE_ENV': '"production"', __LR_SELFTEST__: 'false' },
  logLevel: 'warning',
  plugins: [{ name: 'cap', setup(b) { b.onResolve({ filter: /^liftrank:capacitor$/ }, () => ({ path: 'c', namespace: 'lr' })); b.onLoad({ filter: /.*/, namespace: 'lr' }, () => ({ contents: 'export {};', loader: 'js' })); } }],
});
const files = readdirSync(join(out, 'harness'));
const js = files.find((f) => f.endsWith('.js'));
const css = files.find((f) => f.endsWith('.css'));
let html = readFileSync(join(out, 'index.html'), 'utf8');
html = html.replace(/<link rel="stylesheet" href="\.\/assets\/[^"]+">/, `<link rel="stylesheet" href="./harness/${css}">`).replace(/<script type="module" src="\.\/assets\/[^"]+"><\/script>/, `<script type="module" src="./harness/${js}"></script>`);
writeFileSync(join(out, 'index.html'), html);

const server = startServer(out, PORT);
const exe = process.env.CHROME_PATH || (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
const browser = await chromium.launch({ executablePath: exe });
let failed = false;
const check = (c, m) => {
  if (!c) failed = true;
  console.log((c ? '✓ ' : '✗ ') + m);
};

// --- Testdaten
const DAY = 86_400_000;
const now = Date.now();
const ago = (d, h = 17) => {
  const t = new Date(now - d * DAY);
  t.setHours(h, 0, 0, 0);
  return t.getTime();
};
let k = 0;
const w = (start, items, minutes = 55) => ({
  id: 'w' + k++, name: 'Oberkörper', createdAt: start, updatedAt: start, deletedAt: null, startedAt: start, endedAt: start + minutes * 60000,
  exercises: items.map(([ex, sets]) => ({ id: 'we' + k++, exerciseId: ex, sets: sets.map(([wt, r, type = 'work']) => ({ id: 's' + k++, type, weight: wt, reps: r, done: true, doneAt: start + 60000 })) })),
});
// A (Noah): Latzug 50 → 70 kg über 10 Wochen, Multipresse 60 → 80
const A_WORKOUTS = [70, 56, 42, 28, 18, 9, 3].map((d, i) => w(ago(d), [['ex-lat', [[30, 10, 'warmup'], [50 + i * 3.33, 8]]], ['ex-smith-incline', [[60 + i * 3.33, 8]]]]));
A_WORKOUTS[A_WORKOUTS.length - 1].exercises[0].sets[1].weight = 70;
A_WORKOUTS[A_WORKOUTS.length - 1].exercises[1].sets[0].weight = 80;
// B (Ben): Latzug 65 × 8, Multipresse 90 × 6, dazu Trizeps-Pushdown (A hat den nicht)
const B_WORKOUTS = [63, 35, 20, 6, 2].map((d, i) => w(ago(d, 18), [['ex-lat', [[50 + i * 3.75, 8]]], ['ex-smith-incline', [[70 + i * 5, 6]]], ['ex-pushdown', [[25 + i, 12]]]]));
B_WORKOUTS[B_WORKOUTS.length - 1].exercises[0].sets[0].weight = 65;
B_WORKOUTS[B_WORKOUTS.length - 1].exercises[1].sets[0].weight = 90;

const decode = (code) => JSON.parse(inflateRawSync(Buffer.from(code.slice(5).replace(/-/g, '+').replace(/_/g, '/'), 'base64')).toString('utf8'));

async function setupProfile(page, { name, friendId, workouts, color }) {
  await page.goto(`http://localhost:${PORT}/`);
  await page.getByTestId('onb-next').click();
  await page.locator('input[type=date]').fill('2009-05-01');
  await page.getByLabel('Körpergewicht').fill('72');
  await page.getByTestId('onb-next').click();
  await page.getByTestId('onb-next').click();
  await page.getByTestId('onb-finish').click();
  await page.getByTestId('daily-reward').waitFor();
  await page.getByTestId('claim').click();
  await page.waitForTimeout(1200);
  await importBackup(page, (b) => {
    b.data.workouts = workouts;
    b.data.profile = { ...b.data.profile, name, social: { ...(b.data.profile.social ?? {}), friendId, displayName: name, status: name === 'Noah' ? 'Push-Day 💪' : 'Rücken heute', about: '', cardColors: [color, '#2B1631'], equipped: { banner: 'monaco', frame: 'kein', effect: 'kein', nameStyle: 'elfenbein' }, badges: [], badgeDates: {}, showcase: [], share: { avatar: false, banner: false, bodyweight: false, age: false }, createdAt: ago(80) } };
  }, name);
}

async function importBackup(page, mutate, tag) {
  await page.getByTestId('tab-profil').click();
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Backup exportieren' }).first().click();
  const b = JSON.parse(readFileSync(await (await dl).path(), 'utf8'));
  mutate(b);
  const f = join(shots, `_social-${tag}.json`);
  writeFileSync(f, JSON.stringify(b));
  await page.locator('input[type=file][accept*="json"]').setInputFiles(f);
  await page.getByRole('button', { name: 'Ersetzen & importieren' }).click();
  await page.getByText('Backup wiederhergestellt').waitFor();
  await page.waitForTimeout(500);
}

const openFriends = (page, view) => page.evaluate((v) => window.dispatchEvent(new CustomEvent('liftrank:friends', { detail: v ? { view: v } : undefined })), view ?? null);
const closeFriends = async (page) => {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
};

async function myCode(page) {
  await openFriends(page);
  await page.getByTestId('friend-share').click();
  await page.getByTestId('make-code').click();
  const ta = page.getByTestId('my-code');
  await ta.waitFor();
  return ta.inputValue();
}

async function addCode(page, code) {
  await page.getByTestId('friend-code-input').fill(code);
  await page.getByTestId('add-friend-submit').click();
}

const sheetScroll = (page, testId) => page.evaluate((id) => document.querySelector(`[data-testid="${id}"]`)?.scrollIntoView({ block: 'start' }), testId);

async function run(label, ctxOpts) {
  const errors = [];
  const mk = async () => {
    const ctx = await browser.newContext({ ...ctxOpts, acceptDownloads: true, serviceWorkers: 'block', locale: 'de-DE' });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: `http://localhost:${PORT}` });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    return { ctx, page };
  };
  const shot = (page, n) => page.screenshot({ path: join(shots, `55-${n}-${label}.png`) });

  // --- A: Karte teilen
  const A = await mk();
  await setupProfile(A.page, { name: 'Noah', friendId: 'LR-AAAA-0001', workouts: A_WORKOUTS, color: '#C9A35A' });
  await openFriends(A.page);
  await A.page.getByTestId('friends').waitFor();
  check(await A.page.getByText('Noch keine Freunde').isVisible(), `${label}: leere Freundesliste mit Anleitung`);
  await A.page.getByTestId('friend-share').click();
  await A.page.getByTestId('make-code').click();
  const codeA = await A.page.getByTestId('my-code').inputValue();
  await shot(A.page, 'teilen');
  check(/^LRF1:[A-Za-z0-9_-]+$/.test(codeA), `${label}: Code „LRF1:…“ erzeugt (${Math.round(codeA.length / 1024 * 10) / 10} KB)`);
  const cardA = decode(codeA);
  check(cardA.friendId === 'LR-AAAA-0001' && cardA.displayName === 'Noah' && !cardA.avatar && cardA.stats.bodyweightKg == null && cardA.stats.age == null, `${label}: Karte A ohne Profilbild/Gewicht/Alter (Standard)`);
  // Kopieren in die Zwischenablage
  await A.page.getByTestId('copy-code').click();
  const clip = await A.page.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  check(clip === codeA, `${label}: „Kopieren“ legt den Code in die Zwischenablage`);
  await closeFriends(A.page);

  // --- B: Code einfügen
  const B = await mk();
  await setupProfile(B.page, { name: 'Ben', friendId: 'LR-BBBB-0002', workouts: B_WORKOUTS, color: '#8FB4FF' });
  await openFriends(B.page, { name: 'add' });
  await B.page.getByTestId('friend-code-input').waitFor();
  // kaputter Code
  await addCode(B.page, 'LRF1:abcdef');
  await B.page.getByTestId('friend-code-error').waitFor();
  check(/unvollständig|beschädigt|ungültig/i.test(await B.page.getByTestId('friend-code-error').innerText()), `${label}: kaputter Code → verständliche Fehlermeldung`);
  // Code über „Einfügen“ aus der Zwischenablage
  await B.page.bringToFront();
  const wrote = await B.page.evaluate((c) => navigator.clipboard.writeText(`Füg mich hinzu:\n${c}`).then(() => navigator.clipboard.readText()).catch((e) => 'ERR ' + e), codeA);
  await B.page.getByTestId('paste-code').click();
  await B.page.waitForTimeout(300);
  const pasted = await B.page.getByTestId('friend-code-input').inputValue();
  if (pasted !== codeA) console.log('  (Zwischenablage:', wrote.slice(0, 40), '| Feld:', pasted.slice(0, 40), '| Fehler:', await B.page.getByTestId('friend-code-error').innerText().catch(() => '–'), ')');
  check(pasted === codeA, `${label}: „Einfügen“ holt den Code aus der Zwischenablage (auch mit Text drumherum)`);
  await B.page.getByTestId('add-friend-submit').click();
  await B.page.getByTestId('friend-profile').waitFor();
  check((await B.page.getByTestId('friend-profile').innerText()).includes('Noah'), `${label}: Freundesprofil von Noah`);
  check(/Stand: (gerade eben|vor \d+ Minuten)/.test(await B.page.getByTestId('friend-updated').innerText()), `${label}: „Stand: gerade eben“`);
  await B.page.waitForTimeout(700);
  await shot(B.page, 'freund-profil');

  // --- Vergleich
  await B.page.getByTestId('friend-compare').click();
  await B.page.getByTestId('compare').waitFor();
  await B.page.waitForTimeout(1000);
  const codeB = await B.page.evaluate(() => null);
  const cardB = decode(await (async () => {
    // eigene Karte von B zum Nachrechnen: über die Teilen-Ansicht in einem zweiten Tab wäre umständlich – stattdessen im selben Kontext erzeugen
    const p2 = await B.ctx.newPage();
    await p2.goto(`http://localhost:${PORT}/`);
    await p2.waitForTimeout(800);
    const c = await myCode(p2);
    await p2.close();
    return c;
  })());
  void codeB;
  const mode = 'age';
  const meElo = cardB.overall[mode];
  const frElo = cardA.overall[mode];
  const headMe = (await B.page.getByTestId('cmp-me-elo').innerText()).trim();
  const headFr = (await B.page.getByTestId('cmp-friend-elo').innerText()).trim();
  check(headMe === String(meElo ?? '–') && headFr === String(frElo ?? '–'), `${label}: Kopf zeigt Gesamt-Elo beider (Du ${headMe}, Noah ${headFr})`);
  const verdict = await B.page.getByTestId('cmp-verdict').innerText();
  const diff = meElo - frElo;
  check(diff === 0 ? /Gleichstand/.test(verdict) : verdict.includes(`${Math.abs(diff)} Elo`), `${label}: Urteil nennt die Differenz (${diff > 0 ? '+' : ''}${diff} Elo)`);
  check(await B.page.getByTestId('radar').count() === 1 && (await B.page.locator('[data-testid="radar"] polygon[fill-opacity]').count()) === 2, `${label}: Radar mit beiden Profilen`);
  const rows = B.page.getByTestId('cmp-ex-row');
  check((await rows.count()) === 2, `${label}: 2 gemeinsame Übungen (Pushdown hat nur Ben)`);
  const all = (await rows.allInnerTexts()).join('\n');
  check(all.includes('65 kg × 8') && all.includes('70 kg × 8') && all.includes('90 kg × 6') && all.includes('80 kg × 8'), `${label}: Bestsätze beider stimmen mit den Testdaten`);
  const lead = await B.page.getByTestId('cmp-lead').innerText();
  check(/von 2 Übungen/.test(lead), `${label}: Führungszähler „… von 2 Übungen“ (${lead.trim()})`);
  await shot(B.page, 'vergleich-oben');
  await sheetScroll(B.page, 'cmp-bars');
  await B.page.waitForTimeout(400);
  await shot(B.page, 'vergleich-mitte');
  await sheetScroll(B.page, 'cmp-exercises');
  await B.page.waitForTimeout(300);
  await shot(B.page, 'vergleich-uebungen');
  await sheetScroll(B.page, 'cmp-curves');
  await B.page.waitForTimeout(400);
  const paths = await B.page.locator('[data-testid="cmp-curves"] svg path[fill="none"]').count();
  check(paths >= 2, `${label}: Elo-Kurven beider gezeichnet (${paths} Linien)`);
  await B.page.getByRole('radio', { name: '6 Monate' }).click();
  await B.page.getByTestId('cmp-curve-scope').selectOption({ label: 'Latzug' }).catch(async () => {
    const opts = await B.page.locator('[data-testid="cmp-curve-scope"] option').allInnerTexts();
    const lat = opts.find((o) => /Latzug/.test(o));
    if (lat) await B.page.getByTestId('cmp-curve-scope').selectOption({ label: lat });
  });
  await B.page.waitForTimeout(400);
  check((await B.page.locator('[data-testid="cmp-curves"] svg path[fill="none"]').count()) >= 2, `${label}: Kurve „Latzug“ (6 Monate) für beide`);
  await shot(B.page, 'vergleich-kurven');
  await sheetScroll(B.page, 'cmp-progress');
  await B.page.waitForTimeout(300);
  await shot(B.page, 'vergleich-unten');

  // --- Liste + Bestenliste
  await B.page.getByTestId('friends-back').click();
  await B.page.getByTestId('friends-back').click();
  await B.page.getByTestId('friend-list').waitFor();
  check((await B.page.getByTestId('friend-list').locator('.fr-item').count()) === 1, `${label}: Noah in der Freundesliste`);
  const board = B.page.getByTestId('leaderboard');
  check((await board.getByTestId('leader-me').count()) === 1 && (await board.getByTestId('leader-row').count()) === 1, `${label}: Bestenliste mit „Du“ und Noah`);
  await B.page.waitForTimeout(400);
  await shot(B.page, 'freunde-liste');

  // --- eigener Code wird abgelehnt
  await B.page.getByTestId('friend-share').click();
  await B.page.getByTestId('make-code').click();
  const ownB = await B.page.getByTestId('my-code').inputValue();
  await B.page.getByTestId('friends-back').click();
  await B.page.getByTestId('friend-add').click();
  await addCode(B.page, ownB);
  await B.page.getByTestId('friend-code-error').waitFor();
  check(/eigener Code/.test(await B.page.getByTestId('friend-code-error').innerText()), `${label}: eigener Code wird abgelehnt`);
  await B.page.getByTestId('friends-back').click();

  // --- A trainiert weiter → neuer Code → B aktualisiert
  await closeFriends(A.page);
  await importBackup(A.page, (b) => {
    b.data.workouts = [...b.data.workouts, w(ago(0, 9), [['ex-lat', [[75, 8]]]])];
  }, 'A2');
  const codeA2 = await myCode(A.page);
  check(codeA2 !== codeA && decode(codeA2).friendId === 'LR-AAAA-0001', `${label}: neuer Code von A nach weiterem Training`);
  await B.page.getByTestId('friend-add').click();
  await addCode(B.page, codeA2);
  await B.page.getByTestId('friend-profile').waitFor();
  check(await B.page.getByText('Noah aktualisiert').isVisible().catch(() => false), `${label}: Hinweis „Noah aktualisiert“`);
  await B.page.getByTestId('friend-compare').click();
  await B.page.getByTestId('compare').waitFor();
  check((await B.page.getByTestId('cmp-ex-row').allInnerTexts()).join('\n').includes('75 kg × 8'), `${label}: Vergleich zeigt den neuen Bestsatz 75 kg × 8`);
  await B.page.getByTestId('friends-back').click();
  await B.page.getByTestId('friends-back').click();
  check((await B.page.getByTestId('friend-list').locator('.fr-item').count()) === 1, `${label}: aktualisiert statt doppelt`);

  // --- Freund entfernen
  await B.page.getByTestId('friend-list').locator('.fr-item').first().click();
  await B.page.getByTestId('friend-remove').click();
  await B.page.getByTestId('friend-remove-confirm').click();
  await B.page.getByText('Noch keine Freunde').waitFor();
  check(true, `${label}: Freund entfernt`);

  const errs = errors.filter((e) => !/favicon|manifest/i.test(e));
  check(errs.length === 0, `${label}: keine Konsolenfehler${errs.length ? ' – ' + errs.slice(0, 3).join(' | ') : ''}`);
  await A.ctx.close();
  await B.ctx.close();
}

try {
  await run('iphone', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await run('desktop', { viewport: { width: 1280, height: 860 } });
} catch (e) {
  failed = true;
  console.log('✗ Abbruch: ' + (e?.stack ?? e));
} finally {
  await browser.close();
  server.close();
  rmSync(out, { recursive: true, force: true });
}
console.log(failed ? '\nE2E social: FEHLER' : '\nE2E social: alles grün');
process.exit(failed ? 1 : 0);
