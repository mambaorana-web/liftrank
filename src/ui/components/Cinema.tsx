import { useEffect, useState } from 'react';

/** Kino-Hintergrund: langsam treibendes Licht, Filmkorn, Vignette. */
export function CineBackground() {
  return (
    <div className="cine-bg" aria-hidden="true">
      <div className="orb o1" />
      <div className="orb o2" />
      <div className="orb o3" />
      <div className="grain" />
      <div className="vignette" />
    </div>
  );
}

/** Einmaliges Intro pro Sitzung: Logo, Wortmarke, Lichtstreif. */
export function Intro({ logo = './icons/icon-192.png' }: { logo?: string }) {
  const [show, setShow] = useState(() => {
    try {
      if (sessionStorage.getItem('liftrank-intro')) return false;
      sessionStorage.setItem('liftrank-intro', '1');
    } catch {
      /* kein Storage */
    }
    return !(navigator as Navigator & { webdriver?: boolean }).webdriver && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  });
  useEffect(() => {
    if (!show) return;
    const t = setTimeout(() => setShow(false), 2400);
    return () => clearTimeout(t);
  }, [show]);
  if (!show) return null;
  return (
    <div className="intro" onClick={() => setShow(false)} aria-hidden="true">
      <div className="mark">
        <img src={logo} alt="" />
        <div className="word">LIFTRANK</div>
        <div className="sweep" />
      </div>
    </div>
  );
}
