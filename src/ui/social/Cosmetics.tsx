/**
 * Renderer für die Profil-Cosmetics (Katalog: src/social/cosmetics.ts). Alles eigene Entwürfe in SVG/CSS.
 * Animationen nur über transform/opacity (Ausnahme: Namensverläufe verschieben den Hintergrund – winzige Fläche),
 * pausieren außerhalb des Bildschirms (Klasse .sc-paused am Kartenrand) und ruhen bei „Bewegung reduzieren“.
 */
import { useEffect, useId, useMemo, useState, type ReactNode, type RefObject } from 'react';
import { TIERS } from '../../ranking/tiers';
import { BADGES } from '../../social/badges';
import { RankBadge } from '../components/RankBadge';
import '../social.css';

/** Kleiner, fester Zufallsgenerator – Partikel sitzen bei jedem Rendern an derselben Stelle */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** true, solange das Element (teilweise) sichtbar ist – Animationen laufen nur dann */
export function useInView(ref: RefObject<Element | null>, threshold = 0.01): boolean {
  const [v, setV] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((es) => setV(es.some((e) => e.isIntersecting && e.intersectionRatio >= threshold)), { threshold: [0, threshold, 1] });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, threshold]);
  return v;
}

const uid = (s: string) => s.replace(/[^a-zA-Z0-9]/g, '');

// =====================================================================================  Banner (5:2)

export function Banner({ id, customBanner, colors }: { id: string; customBanner?: string; colors?: [string, string] }) {
  const u = uid(useId());
  const [a, b] = colors ?? ['#1d2550', '#3a1f45'];
  if (id === 'custom' && customBanner) {
    return (
      <div className="sc-banner" data-banner="custom">
        <img src={customBanner} alt="" draggable={false} />
        <div className="sc-banner-shade" />
      </div>
    );
  }
  return (
    <div className="sc-banner" data-banner={id}>
      <svg viewBox="0 0 500 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        {BANNERS[id]?.(u, a, b) ?? BANNERS.monaco(u, a, b)}
      </svg>
      <div className="sc-banner-shade" />
    </div>
  );
}

const BANNERS: Record<string, (u: string, a: string, b: string) => ReactNode> = {
  monaco: (u, a, b) => (
    <>
      <defs>
        <linearGradient id={`mo${u}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1b2350" />
          <stop offset=".6" stopColor="#2b1a45" />
          <stop offset="1" stopColor={b} />
        </linearGradient>
        <radialGradient id={`mg${u}`} cx="0.78" cy="0.15" r="0.6">
          <stop offset="0" stopColor={a} stopOpacity=".45" />
          <stop offset="1" stopColor={a} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="500" height="200" fill={`url(#mo${u})`} />
      <rect width="500" height="200" fill={`url(#mg${u})`} />
      {[0, 1, 2, 3].map((i) => (
        <circle key={i} cx="410" cy="10" r={70 + i * 46} fill="none" stroke="#ead7a8" strokeOpacity={0.22 - i * 0.04} strokeWidth="1" />
      ))}
      <path d="M0 168 C120 150 220 186 340 160 S470 150 500 156 V200 H0Z" fill="#090c19" opacity=".35" />
    </>
  ),

  marmor: (u) => (
    <>
      <defs>
        <linearGradient id={`ma${u}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f4f0e8" />
          <stop offset=".55" stopColor="#e2ddd2" />
          <stop offset="1" stopColor="#cfc8ba" />
        </linearGradient>
        <linearGradient id={`mv${u}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#b98d43" />
          <stop offset=".5" stopColor="#f0dcaa" />
          <stop offset="1" stopColor="#8a6a32" />
        </linearGradient>
        <filter id={`mb${u}`}><feGaussianBlur stdDeviation="2.2" /></filter>
      </defs>
      <rect width="500" height="200" fill={`url(#ma${u})`} />
      <g filter={`url(#mb${u})`} stroke="#9b968c" strokeOpacity=".35" fill="none" strokeWidth="3">
        <path d="M-10 40 C80 60 120 20 200 50 S340 110 520 70" />
        <path d="M-10 150 C90 120 160 170 260 140 S400 90 520 130" />
      </g>
      <g stroke={`url(#mv${u})`} fill="none" strokeLinecap="round">
        <path d="M-10 70 C60 80 110 40 170 62 S260 130 330 104 S440 40 520 58" strokeWidth="2.4" />
        <path d="M170 62 C190 90 175 120 210 146" strokeWidth="1.2" />
        <path d="M330 104 C350 128 400 132 420 170 S450 210 470 220" strokeWidth="1.6" />
        <path d="M-10 176 C70 160 120 188 190 172" strokeWidth="1" />
      </g>
    </>
  ),

  carbon: (u) => (
    <>
      <defs>
        <pattern id={`cp${u}`} width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="12" height="12" fill="#141518" />
          <rect width="6" height="6" fill="#23252b" />
          <rect x="6" y="6" width="6" height="6" fill="#1c1e23" />
        </pattern>
        <linearGradient id={`cs${u}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".1" />
          <stop offset=".5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".4" />
        </linearGradient>
      </defs>
      <rect width="500" height="200" fill={`url(#cp${u})`} />
      <rect width="500" height="200" fill={`url(#cs${u})`} />
      <path d="M300 -10 L360 -10 L210 210 L150 210Z" fill="#d7262f" />
      <path d="M372 -10 L388 -10 L238 210 L222 210Z" fill="#e8e9ec" opacity=".85" />
    </>
  ),

  smaragd: (u) => (
    <>
      <defs>
        <radialGradient id={`sg${u}`} cx=".5" cy="1.1" r="1">
          <stop offset="0" stopColor="#1c6b4a" />
          <stop offset="1" stopColor="#06231a" />
        </radialGradient>
      </defs>
      <rect width="500" height="200" fill={`url(#sg${u})`} />
      <g stroke="#c9a35a" fill="none" strokeOpacity=".8">
        {Array.from({ length: 13 }, (_, i) => {
          const ang = (-90 + (i - 6) * 13) * (Math.PI / 180);
          return <line key={i} x1="250" y1="210" x2={250 + Math.cos(ang) * 320} y2={210 + Math.sin(ang) * 320} strokeWidth=".9" />;
        })}
        {[60, 100, 140].map((r) => (
          <path key={r} d={`M${250 - r} 210 A${r} ${r} 0 0 1 ${250 + r} 210`} strokeWidth="1.4" />
        ))}
        <path d="M0 18 H500 M0 24 H500" strokeWidth=".8" strokeOpacity=".5" />
      </g>
    </>
  ),

  nordlicht: (u) => (
    <>
      <defs>
        <linearGradient id={`nb${u}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#050a1c" />
          <stop offset="1" stopColor="#10183a" />
        </linearGradient>
        <linearGradient id={`n1${u}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3cf0b4" stopOpacity="0" />
          <stop offset=".4" stopColor="#3cf0b4" stopOpacity=".75" />
          <stop offset=".75" stopColor="#8f6bff" stopOpacity=".6" />
          <stop offset="1" stopColor="#8f6bff" stopOpacity="0" />
        </linearGradient>
        <filter id={`nf${u}`} x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="9" /></filter>
      </defs>
      <rect width="500" height="200" fill={`url(#nb${u})`} />
      <g filter={`url(#nf${u})`}>
        <path className="sc-wave a" d="M-120 90 C0 30 120 130 250 70 S500 40 620 90 L620 120 C500 70 380 160 250 100 S0 70 -120 120Z" fill={`url(#n1${u})`} />
        <path className="sc-wave b" d="M-120 60 C30 110 150 20 280 60 S520 110 620 50 L620 70 C520 130 400 40 280 80 S20 120 -120 80Z" fill={`url(#n1${u})`} opacity=".7" />
      </g>
      {Array.from({ length: 26 }, (_, i) => {
        const r = rng(i + 7);
        return <circle key={i} cx={r() * 500} cy={r() * 120} r={r() * 1.1 + 0.3} fill="#fff" opacity={0.3 + r() * 0.5} />;
      })}
      <path d="M0 172 L60 150 L110 166 L170 138 L230 160 L300 132 L360 158 L430 140 L500 160 V200 H0Z" fill="#03060f" />
    </>
  ),

  goldfunken: (u) => (
    <>
      <defs>
        <radialGradient id={`gf${u}`} cx=".5" cy="1.2" r="1.1">
          <stop offset="0" stopColor="#4a2f1a" />
          <stop offset=".55" stopColor="#151a3a" />
          <stop offset="1" stopColor="#0b0e22" />
        </radialGradient>
        <radialGradient id={`gs${u}`}>
          <stop offset="0" stopColor="#fff3cf" />
          <stop offset=".45" stopColor="#f0c060" />
          <stop offset="1" stopColor="#f0c060" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="500" height="200" fill={`url(#gf${u})`} />
      {Array.from({ length: 34 }, (_, i) => {
        const r = rng(i * 13 + 1);
        const x = r() * 500;
        const s = 2 + r() * 4;
        return (
          <g key={i} className="sc-rise" style={{ ['--d' as string]: `${5 + r() * 6}s`, ['--dl' as string]: `${-r() * 10}s`, ['--dx' as string]: `${(r() - 0.5) * 40}px` }}>
            <circle cx={x} cy={210} r={s} fill={`url(#gs${u})`} />
          </g>
        );
      })}
    </>
  ),

  neongym: (u) => (
    <>
      <defs>
        <linearGradient id={`ng${u}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a0418" />
          <stop offset="1" stopColor="#1a0630" />
        </linearGradient>
        <filter id={`nn${u}`} x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      <rect width="500" height="200" fill={`url(#ng${u})`} />
      <g stroke="#ff3fb4" strokeOpacity=".45" strokeWidth="1">
        {Array.from({ length: 9 }, (_, i) => <line key={'h' + i} x1="0" x2="500" y1={120 + i * i * 1.3} y2={120 + i * i * 1.3} />)}
        {Array.from({ length: 21 }, (_, i) => <line key={'v' + i} x1={250} y1={120} x2={(i - 10) * 70 + 250} y2={210} />)}
      </g>
      <g filter={`url(#nn${u})`} className="sc-neon">
        <rect x="150" y="70" width="200" height="6" rx="3" fill="#5ff3ff" />
        <rect x="128" y="50" width="14" height="46" rx="4" fill="none" stroke="#5ff3ff" strokeWidth="4" />
        <rect x="358" y="50" width="14" height="46" rx="4" fill="none" stroke="#5ff3ff" strokeWidth="4" />
        <rect x="110" y="58" width="12" height="30" rx="3" fill="none" stroke="#5ff3ff" strokeWidth="4" />
        <rect x="378" y="58" width="12" height="30" rx="3" fill="none" stroke="#5ff3ff" strokeWidth="4" />
      </g>
      <circle cx="250" cy="120" r="60" fill="#ff3fb4" opacity=".12" />
    </>
  ),

  sternennacht: (u) => (
    <>
      <defs>
        <linearGradient id={`st${u}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#060a1f" />
          <stop offset="1" stopColor="#1c1440" />
        </linearGradient>
        <linearGradient id={`ss${u}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity=".95" />
        </linearGradient>
      </defs>
      <rect width="500" height="200" fill={`url(#st${u})`} />
      {Array.from({ length: 70 }, (_, i) => {
        const r = rng(i * 3 + 101);
        const big = r() > 0.88;
        return (
          <circle
            key={i}
            className={big ? 'sc-twinkle' : undefined}
            style={big ? { ['--d' as string]: `${2 + r() * 3}s`, ['--dl' as string]: `${-r() * 4}s` } : undefined}
            cx={r() * 500}
            cy={r() * 190}
            r={big ? 1.8 : r() * 0.9 + 0.3}
            fill="#fff"
            opacity={big ? 1 : 0.35 + r() * 0.5}
          />
        );
      })}
      <g className="sc-shoot">
        <line x1="0" y1="0" x2="90" y2="0" stroke={`url(#ss${u})`} strokeWidth="2" strokeLinecap="round" transform="translate(60 40) rotate(18)" />
      </g>
      <circle cx="420" cy="48" r="22" fill="#f3e4bd" opacity=".92" />
      <circle cx="430" cy="42" r="20" fill="#0b0d26" />
    </>
  ),

  lavastrom: (u) => (
    <>
      <defs>
        <linearGradient id={`lv${u}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ff3d00" />
          <stop offset=".35" stopColor="#ffb02e" />
          <stop offset=".6" stopColor="#ff5a1a" />
          <stop offset="1" stopColor="#ff3d00" />
        </linearGradient>
        <filter id={`lg${u}`} x="-10%" y="-60%" width="120%" height="220%"><feGaussianBlur stdDeviation="6" /></filter>
      </defs>
      <rect width="500" height="200" fill="#120b0b" />
      <path d="M0 0 H500 V60 C420 80 360 50 280 74 S120 60 0 84Z" fill="#1e1414" />
      <path d="M0 200 H500 V150 C430 128 360 160 270 138 S110 150 0 130Z" fill="#1e1414" />
      <g className="sc-glow">
        <path d="M-20 108 C80 82 160 132 260 104 S420 80 520 112" stroke="#ff5a1a" strokeWidth="34" fill="none" filter={`url(#lg${u})`} opacity=".55" />
      </g>
      <g className="sc-flow">
        <path d="M-520 108 C-420 82 -340 132 -240 104 S-80 80 20 112 S180 132 260 104 S420 80 520 112" stroke={`url(#lv${u})`} strokeWidth="14" fill="none" strokeLinecap="round" />
      </g>
      {Array.from({ length: 12 }, (_, i) => {
        const r = rng(i + 400);
        return <path key={i} d={`M${r() * 500} ${r() > 0.5 ? 20 + r() * 40 : 150 + r() * 40} l${6 + r() * 14} ${(r() - 0.5) * 10}`} stroke="#ff7a3a" strokeOpacity=".5" strokeWidth="1.2" />;
      })}
    </>
  ),
};

// =====================================================================================  Avatar-Rahmen

/** Legt einen Rahmen um ein rundes Avatar-Element der Größe `size` (px). Der Rahmen ragt etwas darüber hinaus. */
export function AvatarFrame({ id, children, size }: { id: string; children: ReactNode; size: number }) {
  const u = uid(useId());
  const pad = Math.round(size * 0.2);
  const box = size + pad * 2;
  const art = FRAMES[id];
  return (
    <span className="sc-frame" data-frame={id} style={{ width: box, height: box, ['--av' as string]: `${size}px` }}>
      {art?.back && (
        <svg className="sc-frame-art back" viewBox="0 0 140 140" aria-hidden="true">
          {art.back(u)}
        </svg>
      )}
      <span className="sc-frame-av" style={{ width: size, height: size }}>{children}</span>
      <svg className="sc-frame-art" viewBox="0 0 140 140" aria-hidden="true">
        {(art?.front ?? FRAMES.kein.front!)(u)}
      </svg>
    </span>
  );
}

/** Avatar sitzt in 140er-Zeichenfläche als Kreis um (70,70) mit Radius 50 */
const R = 50;
interface FrameArt {
  back?: (u: string) => ReactNode;
  front?: (u: string) => ReactNode;
}

function laurel(u: string, color: string, color2: string, gem?: string): ReactNode {
  const leaves: ReactNode[] = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const ang = (90 + side * (28 + i * 17)) * (Math.PI / 180);
      const x = 70 + Math.cos(ang) * 58;
      const y = 70 + Math.sin(ang) * 58;
      const rot = (ang * 180) / Math.PI + (side > 0 ? -60 : 60);
      leaves.push(<ellipse key={`${side}${i}`} cx={x} cy={y} rx="4.2" ry="9" transform={`rotate(${rot} ${x} ${y})`} fill={`url(#lf${u})`} stroke={color2} strokeWidth=".5" />);
    }
  }
  return (
    <>
      <defs>
        <linearGradient id={`lf${u}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".9" />
          <stop offset=".35" stopColor={color} />
          <stop offset="1" stopColor={color2} />
        </linearGradient>
      </defs>
      <circle cx="70" cy="70" r={R + 1.5} fill="none" stroke={color} strokeWidth="1.5" opacity=".8" />
      {leaves}
      {gem && (
        <g>
          <path d="M70 118 l5 5 -5 6 -5 -6Z" fill={gem} stroke="#fff" strokeWidth=".6" />
          <path d="M70 22 l4 -5 -4 -5 -4 5Z" fill={gem} stroke="#fff" strokeWidth=".6" />
        </g>
      )}
    </>
  );
}

const FRAMES: Record<string, FrameArt> = {
  kein: { front: () => <circle cx="70" cy="70" r={R + 1} fill="none" stroke="#ead7a8" strokeOpacity=".7" strokeWidth="1.5" /> },
  goldring: {
    front: (u) => (
      <>
        <defs>
          <linearGradient id={`gr${u}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff6d8" />
            <stop offset=".3" stopColor="#e1c27f" />
            <stop offset=".6" stopColor="#8a6a32" />
            <stop offset="1" stopColor="#f0dcaa" />
          </linearGradient>
        </defs>
        <circle cx="70" cy="70" r={R + 5} fill="none" stroke={`url(#gr${u})`} strokeWidth="8" />
        <circle cx="70" cy="70" r={R + 9} fill="none" stroke="#3b2c12" strokeOpacity=".6" strokeWidth=".8" />
        <circle cx="70" cy="70" r={R + 1} fill="none" stroke="#3b2c12" strokeOpacity=".6" strokeWidth=".8" />
        <path d="M30 40 A55 55 0 0 1 60 16" stroke="#fff" strokeOpacity=".85" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      </>
    ),
  },
  pulsring: {
    back: () => <circle className="sc-pulse" cx="70" cy="70" r={R + 8} fill="none" stroke="#ff6b8a" strokeWidth="6" opacity=".55" />,
    front: () => (
      <>
        <circle cx="70" cy="70" r={R + 4} fill="none" stroke="#ff6b8a" strokeWidth="3.5" />
        <circle cx="70" cy="70" r={R + 9} fill="none" stroke="#ff6b8a" strokeOpacity=".35" strokeWidth="1" />
      </>
    ),
  },
  orbit: {
    front: (u) => (
      <>
        <defs>
          <radialGradient id={`ob${u}`}>
            <stop offset="0" stopColor="#fff" />
            <stop offset=".4" stopColor="#9cc0ff" />
            <stop offset="1" stopColor="#9cc0ff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="70" cy="70" r={R + 3} fill="none" stroke="#9cc0ff" strokeOpacity=".7" strokeWidth="1.4" />
        <ellipse cx="70" cy="70" rx={R + 12} ry={R + 12} fill="none" stroke="#9cc0ff" strokeOpacity=".22" strokeWidth="1" strokeDasharray="2 5" />
        <g className="sc-spin">
          <circle cx="70" cy={70 - R - 12} r="7" fill={`url(#ob${u})`} />
          <circle cx="70" cy={70 + R + 12} r="5" fill={`url(#ob${u})`} />
        </g>
      </>
    ),
  },
  flammenkranz: {
    back: (u) => (
      <>
        <defs>
          <linearGradient id={`fl${u}`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#ff3d00" />
            <stop offset=".55" stopColor="#ff9a2e" />
            <stop offset="1" stopColor="#ffe08a" />
          </linearGradient>
        </defs>
        {Array.from({ length: 14 }, (_, i) => {
          const deg = i * (360 / 14);
          const r = rng(i + 50);
          return (
            <g key={i} transform={`rotate(${deg} 70 70)`}>
              <path
                className="sc-flick"
                style={{ ['--d' as string]: `${0.6 + r() * 0.5}s`, ['--dl' as string]: `${-r()}s` }}
                d={`M63 ${70 - R + 3} C62 ${70 - R - 8} 67 ${70 - R - 12} 70 ${70 - R - 16 - r() * 14} C73 ${70 - R - 12} 78 ${70 - R - 8} 77 ${70 - R + 3}Z`}
                fill={`url(#fl${u})`}
              />
            </g>
          );
        })}
      </>
    ),
    front: () => <circle cx="70" cy="70" r={R + 1.5} fill="none" stroke="#ffb02e" strokeWidth="3" />,
  },
  lorbeer: { front: (u) => laurel(u, '#e1c27f', '#8a6a32') },
  platinkranz: { front: (u) => laurel(u, '#bff6ef', '#2a9d93', '#3fd5c8') },
  diamantfacette: {
    front: (u) => {
      const n = 16;
      const pts = (r: number, off = 0) => Array.from({ length: n }, (_, i) => { const a = ((i + off) / n) * Math.PI * 2; return `${70 + Math.cos(a) * r},${70 + Math.sin(a) * r}`; }).join(' ');
      return (
        <>
          <defs>
            <linearGradient id={`df${u}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#e6f0ff" />
              <stop offset=".4" stopColor="#4f8dff" />
              <stop offset=".7" stopColor="#1a3d8f" />
              <stop offset="1" stopColor="#9cc0ff" />
            </linearGradient>
            <linearGradient id={`dh${u}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#fff" stopOpacity="0" />
              <stop offset=".5" stopColor="#fff" stopOpacity=".9" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
          </defs>
          <polygon points={pts(R + 12)} fill="none" stroke={`url(#df${u})`} strokeWidth="9" strokeLinejoin="bevel" />
          <polygon points={pts(R + 12, 0.5)} fill="none" stroke="#e6f0ff" strokeOpacity=".5" strokeWidth=".7" />
          <g className="sc-spin slow">
            <rect x="66" y={70 - R - 18} width="8" height="14" fill={`url(#dh${u})`} transform="rotate(20 70 70)" />
          </g>
        </>
      );
    },
  },
  drachenschwinge: {
    back: (u) => {
      const wing = (
        <>
          <path d="M46 60 L-4 2 Q0 26 -24 30 Q-4 46 -32 64 Q-6 72 -18 96 Q12 84 42 88 Z" fill={`url(#dw${u})`} stroke="#3a0810" strokeWidth="1" strokeLinejoin="round" />
          <path d="M46 60 L-4 2 M44 66 L-24 30 M42 74 L-32 64 M42 82 L-18 96" stroke="#3a0810" strokeOpacity=".7" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        </>
      );
      return (
        <>
          <defs>
            <linearGradient id={`dw${u}`} x1="1" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffd36b" />
              <stop offset=".45" stopColor="#ff5f2e" />
              <stop offset="1" stopColor="#5a0c1c" />
            </linearGradient>
          </defs>
          <g className="sc-wing l">{wing}</g>
          <g transform="translate(140 0) scale(-1 1)"><g className="sc-wing l">{wing}</g></g>
        </>
      );
    },
    front: () => (
      <>
        <circle cx="70" cy="70" r={R + 3} fill="none" stroke="#ff5f2e" strokeWidth="3.5" />
        <circle className="sc-pulse" cx="70" cy="70" r={R + 3} fill="none" stroke="#ffd36b" strokeWidth="1.5" />
      </>
    ),
  },
  serienglut: {
    back: () => <circle className="sc-pulse slow" cx="70" cy="70" r={R + 7} fill="none" stroke="#ff7a4d" strokeWidth="10" opacity=".35" />,
    front: (u) => (
      <>
        <defs>
          <linearGradient id={`sgl${u}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffe08a" />
            <stop offset=".5" stopColor="#ff7a4d" />
            <stop offset="1" stopColor="#b8321a" />
          </linearGradient>
        </defs>
        <g className="sc-spin slow">
          <circle cx="70" cy="70" r={R + 4} fill="none" stroke={`url(#sgl${u})`} strokeWidth="4.5" strokeDasharray="22 6" strokeLinecap="round" />
        </g>
      </>
    ),
  },
};

// =====================================================================================  Profileffekte

/** Überlagerung für die ganze Karte. Liegt absolut über dem Elternelement, fängt keine Eingaben ab. */
export function ProfileEffect({ id }: { id: string }) {
  const parts = useMemo(() => particles(id), [id]);
  if (!id || id === 'kein' || !parts) return null;
  return (
    <div className={'sc-effect fx-' + id} aria-hidden="true">
      {parts}
    </div>
  );
}

function particles(id: string): ReactNode | null {
  const n = id === 'goldregen' ? 42 : id === 'funkenflug' ? 30 : id === 'sternschnuppen' ? 6 : id === 'konfettipuls' ? 30 : id === 'nebel' ? 4 : 0;
  if (!n) return null;
  const COLORS = ['#ead7a8', '#ff7a4d', '#8ff5ea', '#cfb0ff', '#ffe08a', '#9cc0ff'];
  return Array.from({ length: n }, (_, i) => {
    const r = rng(i * 31 + id.length * 7);
    const style: Record<string, string> = {
      left: `${r() * 100}%`,
      ['--d']: `${(id === 'nebel' ? 14 : id === 'sternschnuppen' ? 5 : 3.5) + r() * (id === 'nebel' ? 8 : 4)}s`,
      ['--dl']: `${-r() * 8}s`,
      ['--dx']: `${(r() - 0.5) * 60}px`,
      ['--s']: `${0.5 + r()}`,
    };
    if (id === 'nebel') {
      style.top = `${40 + i * 14}%`;
      style.left = `${-20 + r() * 20}%`;
    }
    if (id === 'sternschnuppen') {
      style.top = `${r() * 45}%`;
      style.left = `${r() * 60}%`;
      style['--dl'] = `${-i * 0.9 - r()}s`;
    }
    if (id === 'konfettipuls') {
      const ang = r() * Math.PI * 2;
      const dist = 60 + r() * 120;
      style.left = '50%';
      style.top = '28%';
      style['--tx'] = `${Math.cos(ang) * dist}px`;
      style['--ty'] = `${Math.sin(ang) * dist * 0.7 + 40}px`;
      style['--rot'] = `${(r() - 0.5) * 720}deg`;
      style.background = COLORS[i % COLORS.length];
      style['--dl'] = `${r() * 0.15}s`;
    }
    return <i key={i} style={style} />;
  });
}

// =====================================================================================  Namensstil

export function StyledName({ id, children }: { id: string; children: ReactNode }) {
  return <span className={'sc-name ns-' + (id || 'elfenbein')}>{children}</span>;
}

// =====================================================================================  Abzeichen

/** Abzeichen-Symbol: Rang-Abzeichen („tier:gold“) als Emblem, sonst das Emoji aus dem Katalog */
export function BadgeIcon({ id, size = 34 }: { id: string; size?: number }) {
  const def = BADGES.find((b) => b.id === id);
  const icon = def?.icon ?? (id.startsWith('tier:') ? id : '🏅');
  if (icon.startsWith('tier:')) {
    const t = TIERS.find((x) => x.id === icon.slice(5));
    if (t) return <span className="sc-badge-ico" style={{ width: size, height: size }}><RankBadge elo={t.min + 170 > t.max ? t.max : t.min + 170} size={size} /></span>;
  }
  return <span className="sc-badge-ico emoji" style={{ width: size, height: size, fontSize: size * 0.6 }}>{icon}</span>;
}
