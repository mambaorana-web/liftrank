/** Wendet Design und Logo aus dem Wallet an: data-theme, theme-color, Favicon, iPhone-Home-Symbol. */
const THEME_COLOR: Record<string, string> = { monaco: '#0e1326', polar: '#061420', emerald: '#06201a', carbon: '#0d0d10' };

export function logoSrc(id: string): string {
  return `./icons/logo-${id}-192.png`;
}

function setLink(rel: string, href: string) {
  let el = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.rel = rel;
    document.head.appendChild(el);
  }
  if (el.getAttribute('href') !== href) el.href = href;
}

export function applyAppearance(theme: string, logo: string) {
  const root = document.documentElement;
  if (root.dataset.theme !== theme) root.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme] ?? THEME_COLOR.monaco);
  setLink('icon', `./icons/logo-${logo}-192.png`);
  setLink('apple-touch-icon', `./icons/logo-${logo}-apple.png`);
  try {
    localStorage.setItem('liftrank-appearance', JSON.stringify({ theme, logo }));
  } catch {
    /* kein Storage */
  }
}

/** Vor dem ersten Rendern: zuletzt genutztes Design sofort setzen, damit nichts aufblitzt. */
export function restoreAppearanceEarly() {
  try {
    const a = JSON.parse(localStorage.getItem('liftrank-appearance') ?? 'null') as { theme: string; logo: string } | null;
    if (a) applyAppearance(a.theme, a.logo);
  } catch {
    /* ignorieren */
  }
}
