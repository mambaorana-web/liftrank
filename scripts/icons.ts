/** Erzeugt alle App-Icons aus src/rewards/logos.ts (benötigt sharp). Aufruf: npm run icons */
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';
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
}
console.log(`✓ Icons für ${LOGO_IDS.join(', ')} erzeugt`);
