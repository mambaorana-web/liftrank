/**
 * Rang-Embleme (eigene Illustrationen, keine fremden Grafiken). Jede Stufe zeigt, wofür ihr Name steht:
 * Eisen = Amboss mit Schmiedehammer · Bronze = Hoplitenhelm auf Rundschild · Silber = Ritterhelm vor gekreuzten Schwertern ·
 * Gold = Siegerpokal im Lorbeerkranz · Platin = geflügelter Wächterschild · Diamant = Brillant mit Eissplittern ·
 * Meister = Großmeister mit Kapuze und Runenkreis · Legende = Drache mit Schwingen und Flammen.
 * Zeichenfläche 120 × 120. Farben kommen aus der Stufe (c = Grundfarbe, gl = Leuchtfarbe).
 */

import type { ReactNode } from 'react';

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function shade(hex: string, f: number): string {
  const c = (v: number) => Math.min(255, Math.max(0, Math.round(v * f)));
  const [r, g, b] = rgb(hex);
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}
export function mix(hex: string, w: number): string {
  const c = (v: number) => Math.round(v + (255 - v) * w);
  const [r, g, b] = rgb(hex);
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}

interface P {
  id: string;
  c: string;
  gl: string;
}

/** Gemeinsame Verläufe: Metall (m), dunkles Metall (d), Leuchten (g), Aura (a), Glanz (s) */
export function EmblemDefs({ id, c, gl }: P) {
  return (
    <>
      <linearGradient id={`m${id}`} x1="0.15" y1="0" x2="0.7" y2="1">
        <stop offset="0" stopColor={mix(c, 0.72)} />
        <stop offset="0.3" stopColor={c} />
        <stop offset="0.58" stopColor={shade(c, 0.48)} />
        <stop offset="0.8" stopColor={mix(c, 0.32)} />
        <stop offset="1" stopColor={shade(c, 0.4)} />
      </linearGradient>
      <linearGradient id={`h${id}`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor={shade(c, 0.45)} />
        <stop offset="0.35" stopColor={mix(c, 0.55)} />
        <stop offset="0.5" stopColor={mix(c, 0.8)} />
        <stop offset="0.7" stopColor={c} />
        <stop offset="1" stopColor={shade(c, 0.4)} />
      </linearGradient>
      <linearGradient id={`d${id}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={shade(c, 0.36)} />
        <stop offset="1" stopColor={shade(c, 0.12)} />
      </linearGradient>
      <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={mix(gl, 0.7)} />
        <stop offset="1" stopColor={gl} />
      </linearGradient>
      <radialGradient id={`a${id}`} cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor={gl} stopOpacity="0.55" />
        <stop offset="0.55" stopColor={gl} stopOpacity="0.16" />
        <stop offset="1" stopColor={gl} stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`e${id}`} cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#fff" />
        <stop offset="0.35" stopColor={mix(gl, 0.4)} />
        <stop offset="1" stopColor={gl} stopOpacity="0" />
      </radialGradient>
      <linearGradient id={`f${id}`} x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stopColor="#ff4d1c" />
        <stop offset="0.5" stopColor="#ffab2e" />
        <stop offset="1" stopColor="#fff2b0" />
      </linearGradient>
    </>
  );
}

const S = (w = 0.9) => ({ strokeWidth: w, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const });

/** Strahlen hinter dem Emblem */
function Rays({ n, inner, outer, color, op = 0.3, cls }: { n: number; inner: number; outer: number; color: string; op?: number; cls?: string }) {
  const d = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const w = (Math.PI / n) * 0.4;
    const p = (r: number, k: number) => `${(60 + r * Math.cos(a + k)).toFixed(1)} ${(58 + r * Math.sin(a + k)).toFixed(1)}`;
    return `M${p(inner, -w)} L${p(outer, 0)} L${p(inner, w)}Z`;
  }).join(' ');
  return <path className={cls} d={d} fill={color} opacity={op} />;
}

/** Fledermaus-/Drachenschwinge oder Federflügel (s = -1 links, 1 rechts) */
function featherWing(s: 1 | -1, cx: number, cy: number, n: number, span: number): { d: string; kiel: string }[] {
  const out: { d: string; kiel: string }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const t = n === 1 ? 0 : i / (n - 1);
    const ang = -48 + t * 78;
    const a = ((s === 1 ? ang : 180 - ang) * Math.PI) / 180;
    const len = span * (1 - t * 0.4);
    const x = cx + s * 4;
    const y = cy - 8 + t * 18;
    const tx = x + len * Math.cos(a);
    const ty = y + len * Math.sin(a);
    const px = -Math.sin(a);
    const py = Math.cos(a);
    const w = 9 - t * 3;
    const bend = s * -0.2 * len;
    const mx = x + len * 0.5 * Math.cos(a);
    const my = y + len * 0.5 * Math.sin(a);
    out.push({
      d: `M${x.toFixed(1)} ${y.toFixed(1)} Q${(mx + px * w + px * bend).toFixed(1)} ${(my + py * w + py * bend).toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)} Q${(mx - px * w * 0.5 + px * bend).toFixed(1)} ${(my - py * w * 0.5 + py * bend).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}Z`,
      kiel: `M${x.toFixed(1)} ${y.toFixed(1)} Q${(mx + px * bend * 0.9).toFixed(1)} ${(my + py * bend * 0.9).toFixed(1)} ${(x + len * 0.85 * Math.cos(a) + px * bend * 0.4).toFixed(1)} ${(y + len * 0.85 * Math.sin(a) + py * bend * 0.4).toFixed(1)}`,
    });
  }
  return out;
}

function Sparkle({ x, y, r, fill = '#fff', cls }: { x: number; y: number; r: number; fill?: string; cls?: string }) {
  return <path className={cls} d={`M${x} ${y - r} Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y} Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r} Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y} Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r}Z`} fill={fill} />;
}

/* ============================================================== Eisen: Amboss und Schmiedehammer */
function Eisen({ id, c, gl, rich, lv }: P & { rich: boolean; lv: number }) {
  const aura = rich && lv >= 1;
  const max = rich && lv >= 2;
  const M = `url(#m${id})`;
  return (
    <g>
      {aura && <circle cx="60" cy="58" r="50" fill={`url(#a${id})`} opacity=".7" />}
      {lv >= 2 && (
        <>
{/* Funkenflug */}
      <g className="em-sparks">
        {[[-38, 20], [-60, 26], [-80, 18], [-105, 24], [-125, 18], [-145, 22], [-20, 16]].map(([deg, len], i) => {
          const a = (deg * Math.PI) / 180;
          return <line key={i} x1={58 + 8 * Math.cos(a)} y1={56 + 8 * Math.sin(a)} x2={58 + (8 + len) * Math.cos(a)} y2={56 + (8 + len) * Math.sin(a)} stroke={i % 2 ? '#ffb347' : '#ffe08a'} strokeWidth={i % 3 ? 1.4 : 2} strokeLinecap="round" />;
        })}
        <circle cx="58" cy="56" r="7" fill={`url(#e${id})`} />
      </g>
              </>
      )}
      {lv >= 1 && (
        <>
{/* Hammer: Stiel und Kopf */}
      <g transform="rotate(-38 76 34)">
        <rect x="74" y="30" width="6" height="40" rx="2.5" fill="#6b4a2c" stroke="#2b1a0e" {...S(0.8)} />
        <rect x="75" y="31" width="2" height="38" rx="1" fill="#9a6d43" opacity=".7" />
        <path d="M62 18 L94 18 Q97 18 97 21 L97 31 Q97 34 94 34 L62 34 Q58 34 58 30 L58 22 Q58 18 62 18Z" fill={M} stroke={shade(c, 0.3)} {...S(1)} />
        <rect x="60" y="20" width="35" height="3" rx="1.5" fill="#fff" opacity=".28" />
      </g>
              </>
      )}
      {/* Amboss */}
      <path d="M10 62 Q24 55 38 55 L98 55 Q101 55 101 58 L101 67 L86 69 Q78 72 77 80 L88 90 L88 99 L32 99 L32 90 L43 80 Q42 72 34 69 L26 68 Q16 67 10 62Z" fill={M} stroke={shade(c, 0.28)} {...S(1.2)} />
      <path d="M14 61 Q26 57.5 38 57.5 L99 57.5" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="1.6" />
      <path d="M32 92 L88 92" stroke={shade(c, 0.3)} strokeWidth="1" />
      <path d="M44 80 Q60 76 76 80" fill="none" stroke={shade(c, 0.3)} strokeWidth="1" />
      {lv >= 1 && (
        <>
{/* Nieten am Fuß */}
      {[40, 52, 68, 80].map((x) => (
        <circle key={x} cx={x} cy="95.5" r="1.6" fill={mix(c, 0.5)} stroke="#111" strokeWidth=".5" />
      ))}
              </>
      )}
      <path d="M86 69 L101 67" stroke={gl} strokeOpacity=".4" strokeWidth="1" />
      {max && (
        <g className="em-eye">
          <rect x="48" y="50" width="22" height="6" rx="2" fill={`url(#f${id})`} />
          <rect x="44" y="46" width="30" height="14" rx="6" fill="#ff8a3d" opacity=".25" />
        </g>
      )}
    </g>
  );
}

/* ============================================================== Bronze: Hoplitenhelm auf Rundschild */
function Bronze({ id, c, gl, rich, lv }: P & { rich: boolean; lv: number }) {
  const aura = rich && lv >= 1;
  const max = rich && lv >= 2;
  const M = `url(#m${id})`;
  return (
    <g>
      {aura && <circle cx="60" cy="60" r="58" fill={`url(#a${id})`} />}
      {/* Rundschild (Aspis) mit Mäander-Ring */}
      <circle cx="60" cy="60" r="50" fill={`url(#d${id})`} stroke={shade(c, 0.3)} strokeWidth="1.2" />
      <circle cx="60" cy="60" r="47" fill="none" stroke={M} strokeWidth="5" />
      {lv >= 1 &&
        Array.from({ length: 24 }, (_, i) => {
          const a = (i / 24) * Math.PI * 2;
          return <rect key={i} x={60 + 47 * Math.cos(a) - 1.4} y={60 + 47 * Math.sin(a) - 1.4} width="2.8" height="2.8" fill={shade(c, 0.35)} transform={`rotate(${(a * 180) / Math.PI + 45} ${60 + 47 * Math.cos(a)} ${60 + 47 * Math.sin(a)})`} />;
        })}
      <circle cx="60" cy="60" r="41" fill="none" stroke={mix(c, 0.4)} strokeOpacity=".35" strokeWidth="1" />
      {lv >= 1 && (
        <>
{/* Helmbusch */}
      <path d="M26 40 Q34 6 60 4 Q86 6 94 40 Q84 22 60 20 Q36 22 26 40Z" fill="#b3261e" stroke="#4a0c08" {...S(1)} />
      {Array.from({ length: 11 }, (_, i) => (
        <path key={i} d={`M${32 + i * 5.6} ${32 - Math.sin((i / 10) * Math.PI) * 18} L${33 + i * 5.6} ${22 - Math.sin((i / 10) * Math.PI) * 14}`} stroke="#ff7a5c" strokeOpacity=".55" strokeWidth="1.2" />
      ))}
              </>
      )}
      {/* Helm */}
      <path d="M60 18 C38 18 30 36 30 56 L30 82 Q30 98 46 101 L52 101 L54 76 L66 76 L68 101 L74 101 Q90 98 90 82 L90 56 C90 36 82 18 60 18Z" fill={M} stroke={shade(c, 0.28)} {...S(1.3)} />
      {/* Augenschlitze, Nasenschutz, Mundspalt */}
      <path d="M34 52 Q45 45 56.5 52 L56 60 Q45 55 34 60Z" fill="#0b0705" />
      <path d="M86 52 Q75 45 63.5 52 L64 60 Q75 55 86 60Z" fill="#0b0705" />
      <path d="M55.5 63 L64.5 63 L66.5 101 L53.5 101Z" fill="#0b0705" />
      {/* Glanzlichter und Zierlinien */}
      <path d="M40 30 Q50 22 60 22" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="2" strokeLinecap="round" />
      <path d="M33 66 Q40 70 44 84" fill="none" stroke={mix(c, 0.6)} strokeOpacity=".7" strokeWidth="1.1" />
      <path d="M87 66 Q80 70 76 84" fill="none" stroke={shade(c, 0.35)} strokeWidth="1.1" />
      <path d="M60 22 L60 48" stroke={shade(c, 0.35)} strokeWidth="1" />
      <path d="M57 49 L63 49 L62 62 L58 62Z" fill={mix(c, 0.35)} stroke={shade(c, 0.3)} strokeWidth=".6" />
      {max && <circle cx="45" cy="56" r="1.4" fill={gl} opacity=".9" className="em-eye" />}
      {max && <circle cx="75" cy="56" r="1.4" fill={gl} opacity=".9" className="em-eye" />}
    </g>
  );
}

/* ============================================================== Silber: Ritterhelm vor gekreuzten Schwertern */
function Sword({ id, c, flip }: { id: string; c: string; flip: boolean }) {
  return (
    <g transform={`rotate(${flip ? 218 : 142} 60 58)`}>
      <path d="M56.5 4 L63.5 4 L64 78 L60 88 L56 78Z" fill={`url(#h${id})`} stroke={shade(c, 0.35)} strokeWidth=".8" />
      <path d="M60 4 L60 80" stroke="#fff" strokeOpacity=".5" strokeWidth=".8" />
      <rect x="44" y="84" width="32" height="5" rx="2.5" fill="#8a6a2e" stroke="#2c210c" strokeWidth=".8" />
      <rect x="57.5" y="89" width="5" height="14" rx="1.5" fill="#3a2714" />
      <circle cx="60" cy="106" r="4" fill="#c49a45" stroke="#2c210c" strokeWidth=".8" />
    </g>
  );
}
function Silber({ id, c, gl, rich, lv }: P & { rich: boolean; lv: number }) {
  const aura = rich && lv >= 1;
  const max = rich && lv >= 2;
  const M = `url(#m${id})`;
  return (
    <g>
      {aura && <circle cx="60" cy="58" r="52" fill={`url(#a${id})`} opacity=".6" />}
      {lv >= 1 && <g transform="translate(0 -2)">
        <Sword id={id} c={c} flip={false} />
        <Sword id={id} c={c} flip />
      </g>}
      {/* Topfhelm */}
      <path d="M36 32 Q60 20 84 32 L86 82 Q86 92 60 100 Q34 92 34 82Z" fill={M} stroke={shade(c, 0.28)} {...S(1.3)} />
      <path d="M60 24 L60 100" stroke={shade(c, 0.35)} strokeWidth="2.2" />
      <path d="M60 24 L60 100" stroke="#fff" strokeOpacity=".35" strokeWidth=".8" transform="translate(1.2 0)" />
      {/* Sehschlitz in Kreuzform */}
      <path d="M39 50 L57.5 50 L57.5 56 L39 56Z" fill="#05070c" />
      <path d="M62.5 50 L81 50 L81 56 L62.5 56Z" fill="#05070c" />
      <path d="M38 48 L82 48" stroke={mix(c, 0.6)} strokeWidth="1.2" />
      <path d="M38 58.5 L82 58.5" stroke={shade(c, 0.35)} strokeWidth="1.2" />
      {/* Atemlöcher */}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <circle key={i} cx={68 + (i % 2) * 6} cy={66 + Math.floor(i / 2) * 6} r="1.5" fill="#05070c" />
      ))}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <circle key={'l' + i} cx={46 + (i % 2) * 6} cy={66 + Math.floor(i / 2) * 6} r="1.5" fill="#05070c" />
      ))}
      <path d="M42 30 Q52 25 58 25" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="2" strokeLinecap="round" />
      {lv >= 2 && (
        <>
{/* Nieten */}
      {[[40, 38], [80, 38], [40, 86], [80, 86]].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="1.6" fill={mix(c, 0.6)} stroke={shade(c, 0.3)} strokeWidth=".5" />
      ))}
              </>
      )}
      {max && <path className="em-glint" d="M44 53 L56 53" stroke={gl} strokeWidth="1.6" strokeLinecap="round" opacity=".9" />}
    </g>
  );
}

/* ============================================================== Gold: Siegerpokal im Lorbeerkranz */
function laurelLeaves(R: number, n: number): string[] {
  const out: string[] = [];
  for (const s of [-1, 1] as const) {
    for (let i = 0; i < n; i++) {
      const th = ((105 + i * (150 / n)) * Math.PI) / 180;
      const x = 60 - s * R * Math.cos(th);
      const y = 62 + R * Math.sin(th);
      const tx = s * Math.sin(th);
      const ty = Math.cos(th);
      const ang = Math.atan2(ty * 0.9 - 0.0, tx * 0.9) + s * 0.5;
      const L = 12;
      const ex = x + L * Math.cos(ang);
      const ey = y + L * Math.sin(ang);
      const px = -Math.sin(ang) * 4.5;
      const py = Math.cos(ang) * 4.5;
      const mx = (x + ex) / 2;
      const my = (y + ey) / 2;
      out.push(`M${x.toFixed(1)} ${y.toFixed(1)} Q${(mx + px).toFixed(1)} ${(my + py).toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)} Q${(mx - px).toFixed(1)} ${(my - py).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}Z`);
    }
  }
  return out;
}
function Gold({ id, c, gl, rich, lv }: P & { rich: boolean; lv: number }) {
  const aura = rich && lv >= 1;
  const max = rich && lv >= 2;
  const M = `url(#m${id})`;
  return (
    <g>
      {max && <Rays n={20} inner={30} outer={58} color={gl} op={0.22} cls="em-rays" />}
      {aura && <circle cx="60" cy="56" r="46" fill={`url(#a${id})`} />}
      {lv >= 1 && (
        <>
{/* Lorbeerkranz */}
      {laurelLeaves(44, 9).map((d, i) => (
        <path key={i} d={d} fill={i % 2 ? '#3f8a3a' : '#5bb04f'} stroke="#173a14" strokeWidth=".6" />
      ))}
              </>
      )}
      {/* Pokal: Henkel */}
      <path d="M36 30 Q18 30 20 46 Q22 60 42 62" fill="none" stroke={M} strokeWidth="5.5" strokeLinecap="round" />
      <path d="M84 30 Q102 30 100 46 Q98 60 78 62" fill="none" stroke={M} strokeWidth="5.5" strokeLinecap="round" />
      {/* Kelch */}
      <path d="M32 22 L88 22 Q88 56 66 68 L54 68 Q32 56 32 22Z" fill={M} stroke={shade(c, 0.32)} {...S(1.3)} />
      <path d="M32 22 L88 22 L87 27 L33 27Z" fill={mix(c, 0.5)} />
      <path d="M40 30 Q42 52 56 62" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="2.4" strokeLinecap="round" />
      {/* Stern auf dem Kelch */}
      <path d="M60 34 L63.2 41.3 L71 42 L65 47.2 L66.9 55 L60 50.9 L53.1 55 L55 47.2 L49 42 L56.8 41.3Z" fill={mix(gl, 0.5)} stroke={shade(c, 0.35)} strokeWidth=".7" />
      {/* Stiel und Sockel */}
      <path d="M55 68 L65 68 L63 80 L57 80Z" fill={M} stroke={shade(c, 0.32)} strokeWidth="1" />
      <ellipse cx="60" cy="81" rx="10" ry="3" fill={mix(c, 0.4)} stroke={shade(c, 0.32)} strokeWidth=".8" />
      <path d="M44 88 L76 88 L80 98 L40 98Z" fill="#2a1d0c" stroke={shade(c, 0.3)} strokeWidth="1" />
      <path d="M42 86 L78 86 L78 89 L42 89Z" fill={M} />
      <rect x="50" y="91" width="20" height="4" rx="1" fill={mix(c, 0.35)} opacity=".9" />
      {max && <Sparkle x={88} y={18} r={5} cls="em-twinkle" />}
      {max && <Sparkle x={30} y={70} r={3.5} cls="em-twinkle em-d2" />}
    </g>
  );
}

/* ============================================================== Platin: geflügelter Wächterschild */
function Platin({ id, c, gl, rich, lv }: P & { rich: boolean; lv: number }) {
  const aura = rich && lv >= 1;
  const max = rich && lv >= 2;
  const M = `url(#m${id})`;
  return (
    <g>
      {aura && <circle cx="60" cy="56" r="52" fill={`url(#a${id})`} />}
      {/* Heiligenschein */}
      {lv >= 2 && <ellipse cx="60" cy="16" rx="18" ry="5" fill="none" stroke={gl} strokeWidth="2.4" className="em-halo" />}
      {lv >= 1 && ([-1, 1] as const).map((s) => (
        <g key={s} className={'em-wing ' + (s === 1 ? 'em-wing-r' : 'em-wing-l')}>
          {featherWing(s, 60 + s * 20, 46, lv >= 2 ? 6 : 4, lv >= 2 ? 38 : 30).map((f, i) => (
            <g key={i}>
              <path d={f.d} fill={i % 2 ? mix(c, 0.55) : mix(c, 0.75)} stroke={shade(c, 0.4)} strokeWidth=".7" />
              <path d={f.kiel} fill="none" stroke={shade(c, 0.5)} strokeOpacity=".6" strokeWidth=".8" />
            </g>
          ))}
        </g>
      ))}
      {/* Wappenschild */}
      <path d="M60 22 L86 30 L86 56 Q86 84 60 100 Q34 84 34 56 L34 30Z" fill={M} stroke={shade(c, 0.3)} {...S(1.4)} />
      <path d="M60 28 L80 34 L80 56 Q80 79 60 93 Q40 79 40 56 L40 34Z" fill={`url(#d${id})`} />
      <path d="M60 28 L80 34 L80 56 Q80 79 60 93 Q40 79 40 56 L40 34Z" fill="none" stroke={mix(c, 0.5)} strokeOpacity=".6" strokeWidth="1" />
      {/* Edelstein im Schild */}
      <path d="M60 42 L72 54 L60 72 L48 54Z" fill={mix(gl, 0.25)} stroke={shade(c, 0.3)} strokeWidth=".9" />
      <path d="M60 42 L72 54 L60 56Z" fill="#fff" opacity=".6" />
      <path d="M48 54 L60 56 L60 72Z" fill={shade(gl, 0.6)} opacity=".6" />
      <path d="M45 30 Q52 27 58 26" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="2" strokeLinecap="round" />
      {max && <Sparkle x={67} y={47} r={4} cls="em-twinkle" />}
    </g>
  );
}

/* ============================================================== Diamant: Brillant mit Eissplittern */
function Diamant({ id, c, gl, rich, lv }: P & { rich: boolean; lv: number }) {
  const aura = rich && lv >= 1;
  const max = rich && lv >= 2;
  const angles = lv >= 2 ? [-150, -120, -95, -70, -40, -15, 15, 165, 195] : lv >= 1 ? [-140, -105, -75, -40] : [];
  const shards = angles.map((deg, i) => {
    const a = (deg * Math.PI) / 180;
    const L = i % 2 ? 46 : 54;
    const w = 6;
    const bx = 60 + 14 * Math.cos(a);
    const by = 58 + 14 * Math.sin(a);
    return `M${(bx - Math.sin(a) * w).toFixed(1)} ${(by + Math.cos(a) * w).toFixed(1)} L${(60 + L * Math.cos(a)).toFixed(1)} ${(58 + L * Math.sin(a)).toFixed(1)} L${(bx + Math.sin(a) * w).toFixed(1)} ${(by - Math.cos(a) * w).toFixed(1)}Z`;
  });
  const top = 34;
  const girdle = 50;
  const bottom = 98;
  return (
    <g>
      {aura && <circle cx="60" cy="58" r="54" fill={`url(#a${id})`} />}
      <g className="em-shards">
        {shards.map((d, i) => (
          <path key={i} d={d} fill={i % 2 ? mix(gl, 0.55) : mix(c, 0.35)} stroke={shade(c, 0.6)} strokeWidth=".6" opacity=".9" />
        ))}
      </g>
      {/* Krone (oben) */}
      <path d={`M36 ${top} L84 ${top} L100 ${girdle} L20 ${girdle}Z`} fill={mix(c, 0.35)} stroke={shade(c, 0.4)} strokeWidth="1" />
      <path d={`M36 ${top} L48 ${girdle} L60 ${top}Z`} fill={mix(gl, 0.6)} />
      <path d={`M60 ${top} L72 ${girdle} L84 ${top}Z`} fill={mix(c, 0.55)} />
      <path d={`M36 ${top} L20 ${girdle} L48 ${girdle}Z`} fill={c} opacity=".85" />
      <path d={`M84 ${top} L100 ${girdle} L72 ${girdle}Z`} fill={shade(c, 0.7)} />
      <path d={`M48 ${girdle} L60 ${top} L72 ${girdle}Z`} fill={mix(gl, 0.85)} />
      {/* Pavillon (unten) */}
      <path d={`M20 ${girdle} L100 ${girdle} L60 ${bottom}Z`} fill={shade(c, 0.75)} stroke={shade(c, 0.4)} strokeWidth="1" />
      <path d={`M20 ${girdle} L48 ${girdle} L60 ${bottom}Z`} fill={mix(c, 0.45)} />
      <path d={`M48 ${girdle} L72 ${girdle} L60 ${bottom}Z`} fill={mix(gl, 0.35)} />
      <path d={`M72 ${girdle} L100 ${girdle} L60 ${bottom}Z`} fill={shade(c, 0.55)} />
      <path d={`M34 ${girdle} L60 ${bottom} L86 ${girdle}`} fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth=".8" />
      <path d={`M20 ${girdle} L100 ${girdle}`} stroke="#fff" strokeOpacity=".8" strokeWidth="1.4" />
      <path d={`M40 ${top + 3} L56 ${top + 3}`} stroke="#fff" strokeOpacity=".9" strokeWidth="2" strokeLinecap="round" />
      {max && (
        <>
          <Sparkle x={74} y={40} r={7} cls="em-twinkle" />
          <Sparkle x={38} y={70} r={4.5} cls="em-twinkle em-d2" />
          <Sparkle x={94} y={22} r={3.5} cls="em-twinkle em-d3" />
        </>
      )}
    </g>
  );
}

/* ============================================================== Meister: Großmeister mit Kapuze und Runenkreis */
function Meister({ id, c, gl, rich, lv }: P & { rich: boolean; lv: number }) {
  const aura = rich && lv >= 1;
  const max = rich && lv >= 2;
  const runes = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    const x = 60 + 48 * Math.cos(a);
    const y = 56 + 48 * Math.sin(a);
    const r = (a * 180) / Math.PI + 90;
    const glyph = ['M-2 -3 L2 3 M2 -3 L-2 3', 'M0 -3 L0 3 M-2 -1 L2 -1', 'M-2 3 L0 -3 L2 3', 'M-2 -3 L2 -3 L-2 3 L2 3'][i % 4];
    return <path key={i} d={glyph} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${r.toFixed(0)})`} stroke={gl} strokeWidth="1.1" fill="none" strokeLinecap="round" />;
  });
  return (
    <g>
      {aura && <circle cx="60" cy="56" r="54" fill={`url(#a${id})`} />}
      {lv >= 1 && (
        <>
{/* Runenkreis */}
      <g className="em-runes">
        <circle cx="60" cy="56" r="52" fill="none" stroke={gl} strokeOpacity=".55" strokeWidth="1" />
        <circle cx="60" cy="56" r="44" fill="none" stroke={gl} strokeOpacity=".55" strokeWidth="1" />
        {runes}
      </g>
              </>
      )}
      {lv >= 2 && (
        <>
{/* Energie-Flammen */}
      <g className="em-flames" opacity=".85">
        <path d="M22 98 Q14 76 26 60 Q24 74 34 78 Q30 66 40 54 Q40 72 48 80 Z" fill={gl} opacity=".45" />
        <path d="M98 98 Q106 76 94 60 Q96 74 86 78 Q90 66 80 54 Q80 72 72 80 Z" fill={gl} opacity=".45" />
      </g>
              </>
      )}
      {/* Robe / Schultern */}
      <path d="M18 104 Q22 78 42 72 L60 80 L78 72 Q98 78 102 104Z" fill={`url(#d${id})`} stroke={shade(c, 0.6)} strokeWidth="1" />
      <path d="M42 72 L60 104 L78 72" fill="none" stroke={mix(gl, 0.3)} strokeWidth="1.6" />
      <path d="M52 86 L60 100 L68 86" fill="none" stroke={gl} strokeOpacity=".6" strokeWidth="1" />
      {/* Kapuze */}
      <path d="M60 14 Q86 16 88 46 Q90 66 78 78 Q70 72 60 72 Q50 72 42 78 Q30 66 32 46 Q34 16 60 14Z" fill={`url(#m${id})`} stroke={shade(c, 0.3)} {...S(1.3)} />
      <path d="M60 14 Q44 18 40 34" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="2" strokeLinecap="round" />
      {/* dunkles Gesicht */}
      <path d="M60 30 Q78 32 78 52 Q78 66 60 72 Q42 66 42 52 Q42 32 60 30Z" fill="#05040a" />
      {/* leuchtende Augen */}
      <g className="em-eyes">
        <path d="M47 50 Q52 46 56 50 Q52 52 47 50Z" fill={mix(gl, 0.5)} />
        <path d="M73 50 Q68 46 64 50 Q68 52 73 50Z" fill={mix(gl, 0.5)} />
        {max && <circle cx="51.5" cy="49.5" r="6" fill={`url(#e${id})`} opacity=".7" />}
        {max && <circle cx="68.5" cy="49.5" r="6" fill={`url(#e${id})`} opacity=".7" />}
      </g>
      {lv >= 2 && (
        <>
{/* Stirnjuwel */}
      <path d="M60 22 L64 27 L60 33 L56 27Z" fill={mix(gl, 0.4)} stroke={shade(c, 0.3)} strokeWidth=".7" />
            </>
      )}
      </g>
  );
}

/* ============================================================== Legende: Drache mit Schwingen und Flammen */
function dragonWing(s: 1 | -1): { mem: string; bones: string } {
  const X = (x: number) => 60 + s * x;
  const sh = [X(14), 52];
  const tips = [
    [X(56), 6],
    [X(60), 30],
    [X(58), 54],
    [X(46), 74],
  ];
  const mem =
    `M${sh[0]} ${sh[1]} L${X(30)} 20 L${tips[0][0]} ${tips[0][1]} ` +
    `Q${X(50)} 22 ${tips[1][0]} ${tips[1][1]} Q${X(50)} 42 ${tips[2][0]} ${tips[2][1]} Q${X(44)} 60 ${tips[3][0]} ${tips[3][1]} Q${X(30)} 66 ${X(18)} 66Z`;
  const bones = [`M${sh[0]} ${sh[1]} L${X(30)} 20 L${tips[0][0]} ${tips[0][1]}`, ...tips.slice(1).map(([x, y]) => `M${X(30)} 20 L${x} ${y}`)].join(' ');
  return { mem, bones };
}
function Legende({ id, c, gl, rich, lv }: P & { rich: boolean; lv: number }) {
  const aura = rich && lv >= 1;
  const max = rich && lv >= 2;
  const M = `url(#m${id})`;
  return (
    <g>
      {max && <Rays n={18} inner={26} outer={60} color={gl} op={0.2} cls="em-rays" />}
      {aura && <circle cx="60" cy="56" r="52" fill={`url(#a${id})`} />}
      {lv >= 2 && (
        <>
{/* Flammen hinter dem Kopf */}
      <g className="em-flames">
        <path d="M30 100 Q20 80 34 64 Q32 78 42 82 Q38 64 52 50 Q50 70 60 76 Q70 70 68 50 Q82 64 78 82 Q88 78 86 64 Q100 80 90 100Z" fill={`url(#f${id})`} opacity=".85" />
      </g>
              </>
      )}
      {lv >= 1 && (
        <>
{/* Schwingen */}
      {([-1, 1] as const).map((s) => {
        const w = dragonWing(s);
        return (
          <g key={s} className={'em-wing ' + (s === 1 ? 'em-wing-r' : 'em-wing-l')}>
            <path d={w.mem} fill={shade(c, 0.55)} stroke={shade(c, 0.3)} strokeWidth="1" opacity=".95" />
            <path d={w.mem} fill={`url(#a${id})`} opacity=".5" />
            <path d={w.bones} fill="none" stroke={mix(c, 0.4)} strokeWidth="1.8" strokeLinecap="round" />
          </g>
        );
      })}
              </>
      )}
      {/* Hörner */}
      <path d="M48 32 Q38 18 24 10 Q40 14 52 26Z" fill={mix(gl, 0.55)} stroke={shade(c, 0.3)} strokeWidth=".9" />
      <path d="M72 32 Q82 18 96 10 Q80 14 68 26Z" fill={mix(gl, 0.55)} stroke={shade(c, 0.3)} strokeWidth=".9" />
      <path d="M44 40 Q34 36 28 26 Q38 32 47 34Z" fill={mix(gl, 0.4)} />
      <path d="M76 40 Q86 36 92 26 Q82 32 73 34Z" fill={mix(gl, 0.4)} />
      {/* Kopf */}
      <path d="M60 22 C74 22 82 32 80 46 L74 64 L68 82 Q60 92 52 82 L46 64 L40 46 C38 32 46 22 60 22Z" fill={M} stroke={shade(c, 0.28)} {...S(1.3)} />
      {/* Schuppen */}
      {[[60, 30], [53, 36], [67, 36], [60, 42], [56, 62], [64, 62], [60, 70]].map(([x, y], i) => (
        <path key={i} d={`M${x - 4} ${y} Q${x} ${y + 4} ${x + 4} ${y}`} fill="none" stroke={shade(c, 0.4)} strokeWidth=".9" />
      ))}
      {/* Brauenwülste und Augen */}
      <path d="M42 44 L56 50 L54 54 L44 50Z" fill={shade(c, 0.4)} />
      <path d="M78 44 L64 50 L66 54 L76 50Z" fill={shade(c, 0.4)} />
      <g className="em-eyes">
        <path d="M45 50 L55 54 L50 56Z" fill="#fff6c2" />
        <path d="M75 50 L65 54 L70 56Z" fill="#fff6c2" />
        <circle cx="50" cy="54" r="6" fill={`url(#e${id})`} opacity=".75" />
        <circle cx="70" cy="54" r="6" fill={`url(#e${id})`} opacity=".75" />
      </g>
      {/* Nüstern, Kiefer, Zähne */}
      <path d="M55 80 Q57 78 58 81 M65 80 Q63 78 62 81" stroke="#1a0b10" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      <path d="M50 70 L53 76 L55 70 M70 70 L67 76 L65 70" fill="#fff" stroke="#fff" strokeWidth=".5" />
      <path d="M54 26 Q60 24 66 26" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="1.8" strokeLinecap="round" />
      {max && <Sparkle x={92} y={52} r={4} cls="em-twinkle" />}
      {max && <Sparkle x={26} y={48} r={3} cls="em-twinkle em-d2" />}
    </g>
  );
}

const MAP: Record<string, (p: P & { rich: boolean; lv: number }) => ReactNode> = { eisen: Eisen, bronze: Bronze, silber: Silber, gold: Gold, platin: Platin, diamant: Diamant, meister: Meister, legende: Legende };

/** lv: Unterstufe 0 = III (schlicht) … 2 = I (alle Details) */
export function Emblem(p: P & { tierId: string; rich: boolean; lv: number }) {
  const E = MAP[p.tierId] ?? Eisen;
  return <E {...p} />;
}
