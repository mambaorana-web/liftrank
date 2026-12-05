/**
 * Build: esbuild bündelt src/main.tsx → dist/assets, erzeugt index.html, kopiert public/ und schreibt den Service Worker
 * mit versionierter Precache-Liste. Optionen: --watch (neu bauen bei Änderungen), --serve (lokaler Server auf :5173).
 */
import { build, context } from 'esbuild';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const watch = process.argv.includes('--watch');
const serve = process.argv.includes('--serve');

/**
 * Virtuelles Modul `liftrank:capacitor`: bindet @capacitor/core ein, sobald es installiert ist (npm install auf dem Mac).
 * Capacitor meldet native Plugins erst über `registerPlugin` an – ohne core blieben sie in der App unsichtbar.
 * Ohne Installation (reine PWA) ist das Modul leer, der Web-Build bleibt unverändert.
 */
const hasCapacitor = existsSync(join(root, 'node_modules/@capacitor/core/package.json'));
const capacitorPlugin = {
  name: 'liftrank-capacitor',
  setup(b) {
    b.onResolve({ filter: /^liftrank:capacitor$/ }, () => ({ path: 'capacitor', namespace: 'liftrank' }));
    b.onLoad({ filter: /.*/, namespace: 'liftrank' }, () => ({
      contents: hasCapacitor
        ? "import { Capacitor, registerPlugin } from '@capacitor/core'; globalThis.__lrCapacitor = { Capacitor, registerPlugin };"
        : 'export {};',
      resolveDir: root,
      loader: 'js',
    }));
  },
};

/** @type {import('esbuild').BuildOptions} */
const options = {
  plugins: [capacitorPlugin],
  entryPoints: [join(root, 'src/main.tsx')],
  bundle: true,
  minify: !watch,
  sourcemap: watch ? 'inline' : false,
  format: 'esm',
  target: ['es2020', 'safari15', 'chrome100', 'edge100'],
  jsx: 'automatic',
  outdir: join(dist, 'assets'),
  entryNames: 'app-[hash]',
  assetNames: '[name]-[hash]',
  loader: { '.json': 'json' },
  define: { 'process.env.NODE_ENV': JSON.stringify(watch ? 'development' : 'production'), __LR_SELFTEST__: JSON.stringify(process.env.LR_SELFTEST === '1') },
  metafile: true,
  legalComments: 'none',
  logLevel: 'warning',
};

function listFiles(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? listFiles(p) : [p];
  });
}

function finish(result) {
  const outputs = Object.keys(result.metafile.outputs).map((p) => relative(dist, join(root, p)).replace(/\\/g, '/'));
  const js = outputs.find((p) => p.endsWith('.js'));
  const css = outputs.find((p) => p.endsWith('.css'));
  cpSync(join(root, 'public'), dist, { recursive: true });
  const html = readFileSync(join(root, 'index.html'), 'utf8')
    .replace('<!--CSS-->', css ? `<link rel="stylesheet" href="./${css}">` : '')
    .replace('<!--JS-->', `<script type="module" src="./${js}"></script>`);
  writeFileSync(join(dist, 'index.html'), html);
  const files = listFiles(dist)
    .map((p) => relative(dist, p).replace(/\\/g, '/'))
    .filter((p) => p !== 'sw.js' && !p.endsWith('.map'));
  const hash = createHash('sha256');
  for (const f of files.sort()) hash.update(f).update(readFileSync(join(dist, f)));
  const version = hash.digest('hex').slice(0, 10);
  const sw = readFileSync(join(root, 'src/sw.template.js'), 'utf8')
    .replace('__VERSION__', version)
    .replace('__FILES__', JSON.stringify(['./', ...files.map((f) => './' + f)]));
  writeFileSync(join(dist, 'sw.js'), sw);
  const kb = (p) => (statSync(join(dist, p)).size / 1024).toFixed(0);
  console.log(`✓ Build ${version}${hasCapacitor ? ' (mit Capacitor)' : ''} – ${js} (${kb(js)} KB)${css ? `, ${css} (${kb(css)} KB)` : ''}, ${files.length} Dateien im Precache`);
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

if (watch) {
  const ctx = await context({
    ...options,
    plugins: [capacitorPlugin, { name: 'finish', setup: (b) => b.onEnd((r) => r.errors.length || finish(r)) }],
  });
  await ctx.watch();
  console.log('… beobachte Änderungen');
} else {
  finish(await build(options));
}

if (serve) {
  const { startServer } = await import('./serve.mjs');
  startServer(dist, 5173);
}
if (!existsSync(join(dist, 'index.html')) && !watch) process.exit(1);
