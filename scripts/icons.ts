/** Erzeugt alle App-Icons aus src/rewards/logos.ts (benötigt sharp). Aufruf: npm run icons */
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('native/ios/icons', { recursive: true });
import { LOGO_IDS, logoSvg } from '../src/rewards/logos.ts';

for (const id of LOGO_IDS) {
  const full = Buffer.from(logoSvg(id));
  const mask = Buffer.from(logoSvg(id, true));
  if (id === 'klassik') {
    writeFileSync('public/icons/favicon.svg', logoSvg(id));
    await sharp(full).resize(192).png().toFile('public/icons/icon-192.png');
    await sharp(full).resize(512).png().toFile('public/icons/icon-512.png');
    await sharp(mask).resize(512).png().toFile('public/icons/icon-maskable-512.png');
    await sharp(mask).resize(180).png().toFile('public/icons/apple-touch-icon.png');
  }
  await sharp(full).resize(192).png().toFile(`public/icons/logo-${id}-192.png`);
  await sharp(mask).resize(180).png().toFile(`public/icons/logo-${id}-apple.png`);
  // Alternative App-Symbole der nativen iOS-App (Klassik ist das Standard-Symbol)
  if (id !== 'klassik') {
    await sharp(mask).resize(120).png().toFile(`native/ios/icons/icon-${id}@2x.png`);
    await sharp(mask).resize(180).png().toFile(`native/ios/icons/icon-${id}@3x.png`);
  }
}
// App-Store-/Play-Store-Quellen für @capacitor/assets: 1024er-Icon OHNE Transparenz (Pflicht bei Apple) und Splash
import { mkdirSync } from 'node:fs';
mkdirSync('assets', { recursive: true });
const BG = { r: 11, g: 14, b: 34, alpha: 1 };
await sharp(Buffer.from(logoSvg('klassik', true))).resize(1024, 1024).flatten({ background: BG }).png().toFile('assets/icon-only.png');
await sharp(Buffer.from(logoSvg('klassik', true))).resize(1024, 1024).flatten({ background: BG }).png().toFile('assets/icon-foreground.png');
await sharp({ create: { width: 1024, height: 1024, channels: 4, background: BG } }).png().toFile('assets/icon-background.png');
const logo = await sharp(Buffer.from(logoSvg('klassik'))).resize(560, 560).png().toBuffer();
for (const [name, bg] of [['splash.png', BG], ['splash-dark.png', BG]] as const)
  await sharp({ create: { width: 2732, height: 2732, channels: 4, background: bg } }).composite([{ input: logo, gravity: 'center' }]).png().toFile(`assets/${name}`);
console.log(`✓ Icons für ${LOGO_IDS.join(', ')} erzeugt + App-Store-Quellen in assets/`);
