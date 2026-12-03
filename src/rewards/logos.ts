/** App-Logos als SVG-Strings (512 × 512). Werden in der App angezeigt und von scripts/icons.mjs zu PNGs gerendert. */

const klassik = (pad = 1) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs><linearGradient id="g" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="#f8ecca"/><stop offset=".35" stop-color="#e1c27f"/><stop offset=".7" stop-color="#a87d38"/><stop offset="1" stop-color="#f0dcaa"/></linearGradient>
<radialGradient id="b" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="#26305e"/><stop offset=".6" stop-color="#151a38"/><stop offset="1" stop-color="#2b1631"/></radialGradient></defs>
<rect width="512" height="512" fill="url(#b)"/>
<g transform="translate(256 262) scale(${pad})">
<path d="M0-190 165-95V95L0 190-165 95V-95Z" fill="none" stroke="url(#g)" stroke-width="30" stroke-linejoin="round"/>
<path d="M-85 20 0-50 85 20" fill="none" stroke="url(#g)" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M-85 95 0 25 85 95" fill="none" stroke="#e1c27f" stroke-opacity=".4" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/>
</g></svg>`;

const blitz = (pad = 1) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs>
<pattern id="cw" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#111114"/><rect width="8" height="8" fill="#1e1e23"/><rect x="8" y="8" width="8" height="8" fill="#1e1e23"/></pattern>
<linearGradient id="rd" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#ff7a6b"/><stop offset=".5" stop-color="#e0202e"/><stop offset="1" stop-color="#8f0d18"/></linearGradient>
<linearGradient id="sv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#b9bcc6"/></linearGradient>
<linearGradient id="sh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>
</defs>
<rect width="512" height="512" fill="url(#cw)"/>
<g transform="translate(256 258) scale(${pad}) translate(-256 -258)">
<path d="M256 70 L410 128 V258 C410 350 340 412 256 448 C172 412 102 350 102 258 V128 Z" fill="url(#rd)" stroke="#2a0a0e" stroke-width="10"/>
<path d="M256 70 L410 128 V258 C410 300 395 335 370 364 L140 134 Z" fill="url(#sh)"/>
<path d="M292 116 L188 282 H252 L224 398 L334 220 H268 Z" fill="url(#sv)" stroke="#5a0710" stroke-width="6" stroke-linejoin="round"/>
</g></svg>`;

const krone = (pad = 1) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs>
<linearGradient id="c" x1="0" y1="0" x2="0.2" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#a3acbb"/><stop offset=".55" stop-color="#f4f6fa"/><stop offset=".8" stop-color="#6b7383"/><stop offset="1" stop-color="#d9dde6"/></linearGradient>
<radialGradient id="bg" cx=".5" cy=".4" r=".75"><stop offset="0" stop-color="#1d2028"/><stop offset="1" stop-color="#040406"/></radialGradient>
</defs>
<rect width="512" height="512" fill="url(#bg)"/>
<g transform="translate(256 256) scale(${pad}) translate(-256 -256)">
<circle cx="256" cy="256" r="178" fill="none" stroke="url(#c)" stroke-width="16"/>
<circle cx="256" cy="256" r="156" fill="none" stroke="#ffffff" stroke-opacity=".12" stroke-width="2"/>
<path d="M150 322 L128 186 L204 246 L256 150 L308 246 L384 186 L362 322 Z" fill="url(#c)" stroke="#2b2f38" stroke-width="5" stroke-linejoin="round"/>
<rect x="150" y="334" width="212" height="32" rx="8" fill="url(#c)" stroke="#2b2f38" stroke-width="5"/>
<circle cx="128" cy="180" r="14" fill="url(#c)"/><circle cx="256" cy="142" r="16" fill="url(#c)"/><circle cx="384" cy="180" r="14" fill="url(#c)"/>
<circle cx="256" cy="290" r="13" fill="#7fb4ff" stroke="#2b2f38" stroke-width="4"/>
</g></svg>`;

function leaves(side: 1 | -1): string {
  // Zweig entlang eines Kreisbogens (y nach unten): links 100°→230°, rechts 80°→-50°
  let out = '';
  for (let i = 0; i < 10; i++) {
    const deg = side === -1 ? 100 + i * 13 : 80 - i * 13;
    const t = (deg * Math.PI) / 180;
    const r = 158 + (i % 2 ? 16 : -16);
    const x = 256 + r * Math.cos(t);
    const y = 262 + r * Math.sin(t);
    const rot = deg + (i % 2 ? 18 : -18) * side;
    out += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="14" ry="33" transform="rotate(${rot.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="url(#gl)"/>`;
  }
  return out;
}

const lorbeer = (pad = 1) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs>
<radialGradient id="e" cx=".5" cy=".35" r=".8"><stop offset="0" stop-color="#16654b"/><stop offset=".65" stop-color="#0a3528"/><stop offset="1" stop-color="#04190f"/></radialGradient>
<linearGradient id="gl" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#f7e7bb"/><stop offset=".5" stop-color="#d4ab5c"/><stop offset="1" stop-color="#8f6a28"/></linearGradient>
</defs>
<rect width="512" height="512" fill="url(#e)"/>
<g transform="translate(256 256) scale(${pad}) translate(-256 -256)">
${leaves(1)}${leaves(-1)}
<path d="M218 424 Q256 404 294 424" fill="none" stroke="url(#gl)" stroke-width="9" stroke-linecap="round"/>
<text x="256" y="312" text-anchor="middle" font-family="Didot, 'Bodoni 72', 'DejaVu Serif', Georgia, serif" font-size="150" font-weight="700" fill="url(#gl)" letter-spacing="-6">LR</text>
</g></svg>`;

const MAKERS: Record<string, (pad?: number) => string> = { klassik, blitz, krone, lorbeer };

export const LOGO_IDS = Object.keys(MAKERS);

export function logoSvg(id: string, maskable = false): string {
  const make = MAKERS[id] ?? klassik;
  return make(maskable ? 0.72 : 1);
}

export function logoDataUri(id: string): string {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(logoSvg(id));
}
