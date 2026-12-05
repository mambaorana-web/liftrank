/**
 * Rangkarte als Bild (1080 × 1350, Hochformat für Story/Chat). Hintergrund, Texte und Rahmen zeichnet ein Canvas;
 * das Abzeichen wird aus dem bereits gerenderten SVG der Karte übernommen (alle Verläufe stecken in dessen <defs>).
 */

export interface ShareCardData {
  tierLabel: string;
  tierId: string;
  color: string;
  glow: string;
  elo: number;
  exercise: string;
  weight: string;
  reps: number;
  /** z. B. „Stärker als 73 % der trainierenden 17-Jährigen“ */
  line?: string;
  date: number;
}

const W = 1080;
const H = 1350;
const SERIF = "ui-serif, 'New York', Georgia, 'Times New Roman', serif";
const SANS = "-apple-system, system-ui, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Text auf höchstens `maxLines` Zeilen umbrechen (letzte Zeile mit …) */
export function wrapLines(measure: (s: string) => number, text: string, maxWidth: number, maxLines = 2): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? cur + ' ' + w : w;
    if (measure(next) <= maxWidth || !cur) cur = next;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (last.length > 1 && measure(last + ' …') > maxWidth) last = last.slice(0, -1);
    kept[maxLines - 1] = last.trimEnd() + ' …';
    return kept;
  }
  return lines;
}

async function svgToImage(svg: SVGSVGElement, size: number): Promise<HTMLImageElement | null> {
  try {
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    // Aura und Strahlen ragen über den Rand – Ausschnitt etwas größer machen, damit im Bild nichts abgeschnitten wird
    const vb = (clone.getAttribute('viewBox') ?? '0 0 120 124').split(/\s+/).map(Number);
    const pad = vb[2] * 0.08;
    clone.setAttribute('viewBox', `${vb[0] - pad} ${vb[1] - pad} ${vb[2] + 2 * pad} ${vb[3] + 2 * pad}`);
    clone.setAttribute('width', String(size));
    clone.setAttribute('height', String(Math.round((size * (vb[3] + 2 * pad)) / (vb[2] + 2 * pad))));
    clone.removeAttribute('class');
    clone.removeAttribute('style');
    const xml = new XMLSerializer().serializeToString(clone);
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
    await img.decode();
    return img;
  } catch {
    return null;
  }
}

export async function renderShareCard(d: ShareCardData, badge: SVGSVGElement | null): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const accent = d.tierId === 'eisen' ? '#F5EEDF' : d.glow;

  // Hintergrund: Mitternachtsblau → Pflaume, Licht in Rangfarbe von oben
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0E1326');
  bg.addColorStop(1, '#2B1631');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 560, 40, W / 2, 560, 640);
  glow.addColorStop(0, rgba(d.glow, 0.42));
  glow.addColorStop(0.55, rgba(d.color, 0.14));
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  const vignette = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.8);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);

  // Gold-Haarlinie
  roundRect(ctx, 36, 36, W - 72, H - 72, 44);
  ctx.strokeStyle = 'rgba(234,215,168,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#EAD7A8';
  ctx.font = `600 40px ${SERIF}`;
  ctx.fillText('LiftRank', W / 2, 122);

  ctx.fillStyle = accent;
  ctx.font = `600 104px ${SERIF}`;
  ctx.fillText(d.tierLabel, W / 2, 262);
  ctx.font = `700 50px ${SANS}`;
  ctx.fillText(`${d.elo} Elo`, W / 2, 332);

  const img = badge ? await svgToImage(badge, 560) : null;
  if (img) ctx.drawImage(img, (W - img.width) / 2, 362, img.width, img.height);

  // Übungsname
  ctx.fillStyle = '#F5EEDF';
  ctx.font = `700 52px ${SANS}`;
  const lines = wrapLines((s) => ctx.measureText(s).width, d.exercise, W - 200, 2);
  const nameY = lines.length > 1 ? 962 : 1004;
  lines.forEach((l, i) => ctx.fillText(l, W / 2, nameY + i * 62));

  // Gewicht × Wiederholungen als Pillen wie auf der Karte
  const pillY = 1066;
  const pillW = 300;
  const pillH = 96;
  const gap = 28;
  const x1 = W / 2 - pillW - gap / 2;
  const x2 = W / 2 + gap / 2;
  roundRect(ctx, x1, pillY, pillW, pillH, 26);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.stroke();
  roundRect(ctx, x2, pillY, pillW, pillH, 26);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.font = `800 50px ${SANS}`;
  ctx.fillStyle = '#F5EEDF';
  ctx.fillText(`${d.weight} kg`, x1 + pillW / 2, pillY + 66);
  ctx.fillStyle = '#10121f';
  ctx.fillText(`${d.reps} Wdh.`, x2 + pillW / 2, pillY + 66);

  ctx.font = `500 30px ${SANS}`;
  ctx.fillStyle = 'rgba(245,238,223,0.78)';
  if (d.line) ctx.fillText(d.line, W / 2, 1222);
  ctx.fillStyle = 'rgba(245,238,223,0.5)';
  ctx.font = `400 26px ${SANS}`;
  ctx.fillText(`Satz vom ${new Date(d.date).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}`, W / 2, d.line ? 1268 : 1240);

  return await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Bild konnte nicht erstellt werden'))), 'image/png'));
}
