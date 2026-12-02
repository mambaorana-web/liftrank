/** Erzeugt die App-Icons aus einem SVG (einmalig; Ergebnis liegt in public/icons). Benötigt sharp. */
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';
const logo = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs><linearGradient id="g" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="#f8ecca"/><stop offset=".35" stop-color="#e1c27f"/><stop offset=".7" stop-color="#a87d38"/><stop offset="1" stop-color="#f0dcaa"/></linearGradient>
<radialGradient id="b" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="#26305e"/><stop offset=".6" stop-color="#151a38"/><stop offset="1" stop-color="#2b1631"/></radialGradient></defs>
<rect width="512" height="512" fill="url(#b)"/>
<g transform="translate(256 262) scale(${pad})">
<path d="M0-190 165-95V95L0 190-165 95V-95Z" fill="none" stroke="url(#g)" stroke-width="30" stroke-linejoin="round"/>
<path d="M-85 20 0-50 85 20" fill="none" stroke="url(#g)" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M-85 95 0 25 85 95" fill="none" stroke="#e1c27f" stroke-opacity=".4" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/>
</g></svg>`;
const full = logo(1), mask = logo(0.72);
writeFileSync('public/icons/favicon.svg', full);
await sharp(Buffer.from(full)).resize(192).png().toFile('public/icons/icon-192.png');
await sharp(Buffer.from(full)).resize(512).png().toFile('public/icons/icon-512.png');
await sharp(Buffer.from(mask)).resize(512).png().toFile('public/icons/icon-maskable-512.png');
await sharp(Buffer.from(mask)).resize(180).png().toFile('public/icons/apple-touch-icon.png');
console.log('✓ Icons erzeugt');
