/**
 * Monatsrückblick – Vollbild-Geschichte mit eigener, live erzeugter Musik (src/ui/music.ts).
 *
 * Bedienung: rechts tippen = weiter, links tippen = zurück, gedrückt halten = anhalten, nach unten wischen = schließen.
 * Jede Seite läuft ~6 s und geht dann von selbst weiter. Die letzte Seite wartet.
 *
 * Einbau: <RecapHost /> einmal in App.tsx, <RecapEntryCard /> auf der Startseite. Öffnen per openRecap('JJJJ-MM')
 * (möglichst direkt im Klick-Handler – dann darf iOS die Musik sofort starten) oder per
 * window.dispatchEvent(new CustomEvent('liftrank:recap', { detail: { month } })).
 *
 * Inhaltlich gilt: nur Leistung und Dranbleiben – Fotos werden gezeigt, nie bewertet.
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent as RPointerEvent, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { getPhotoBlob, useAppState, type AppState } from '../../app/store';
import { buildMonthRecap, fmtMinutes, monthOf, recapAvailable, seedFor, volumeComparison, type MonthRecap, type RecapInput } from '../../recap/logic';
import { POSE_LABEL } from '../../photos/types';
import { fmtInt, fmtKg } from '../format';
import { Icon } from '../icons';
import { haptic, toast } from '../components/kit';
import { RankBadge, tierRgba } from '../components/RankBadge';
import { isMusicPlaying, pauseRecapMusic, resumeRecapMusic, setRecapSection, startRecapMusic, stopRecapMusic } from '../music';
import { saveFile } from '../share';
import '../recap.css';

const PAGE_MS = 6000;
const HOLD_MS = 220;

function NoteIcon({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 18V5l11-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="17" cy="16" r="3" />
    </svg>
  );
}

// ---------------------------------------------------------------- Öffnen/Schließen (kleiner eigener Store)
let openMonth: string | null = null;
const subs = new Set<() => void>();
const emitOpen = () => subs.forEach((f) => f());
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};

const MUSIC_KEY = 'lr-recap-music';
const SEEN_KEY = 'lr-recap-seen';
function musicPref(): boolean {
  try {
    return localStorage.getItem(MUSIC_KEY) !== 'off';
  } catch {
    return true;
  }
}
function setMusicPref(on: boolean) {
  try {
    localStorage.setItem(MUSIC_KEY, on ? 'on' : 'off');
  } catch {
    /* privat/ohne Speicher – egal */
  }
}
function seenMonths(): string[] {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]');
  } catch {
    return [];
  }
}
function markSeen(month: string) {
  try {
    const list = seenMonths().filter((m) => m !== month);
    localStorage.setItem(SEEN_KEY, JSON.stringify([month, ...list].slice(0, 24)));
  } catch {
    /* egal */
  }
}

let musicStartedFor: string | null = null;

/** Rückblick öffnen. Im Klick-Handler aufrufen, damit die Musik sofort starten darf (iOS). */
export function openRecap(month: string, opts: { music?: boolean } = {}) {
  openMonth = month;
  musicStartedFor = null;
  if ((opts.music ?? true) && musicPref()) {
    startRecapMusic(seedFor(month));
    setRecapSection(0);
    musicStartedFor = month;
  }
  emitOpen();
}

export function closeRecap() {
  openMonth = null;
  musicStartedFor = null;
  stopRecapMusic(500);
  emitOpen();
}

function inputFrom(s: AppState, now: number): Omit<RecapInput, 'month'> {
  return {
    workouts: s.workouts,
    exercises: s.exercises,
    equipment: s.equipment,
    bodyweights: s.bodyweights,
    profile: s.profile,
    wallet: s.wallet,
    photos: s.photos ?? [],
    steps: s.steps,
    now,
  };
}

// ---------------------------------------------------------------- Hilfs-Komponenten
function reduced(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function CountUp({ value, format = (n: number) => fmtInt(n), ms = 1300 }: { value: number; format?: (n: number) => string; ms?: number }) {
  const [v, setV] = useState(reduced() ? value : 0);
  useEffect(() => {
    if (reduced()) return setV(value);
    let raf = 0;
    const t0 = performance.now();
    const loop = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      setV(value * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return <span className="num">{format(v)}</span>;
}

function usePhotoUrl(id: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!id) return;
    let u: string | null = null;
    let alive = true;
    getPhotoBlob(id, 'full')
      .then((b) => {
        if (!alive || !b) return;
        u = URL.createObjectURL(b);
        setUrl(u);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      if (u) URL.revokeObjectURL(u);
      setUrl(null);
    };
  }, [id]);
  return url;
}

function fmtDay(iso: string): string {
  return new Date(iso + 'T12:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long' });
}

// ---------------------------------------------------------------- Seiten
interface Page {
  id: string;
  /** Musik-Teil: 0 Intro, 1 Groove, 2 Höhepunkt, 3 Outro */
  section: 0 | 1 | 2 | 3;
  /** Farbwelt: zwei Verlaufsfarben + Lichtschein */
  bg: [string, string, string];
  render: () => ReactNode;
}

function PhotoPair({ r, locked }: { r: MonthRecap; locked: boolean }) {
  const first = usePhotoUrl(r.photoCompare?.firstId);
  const last = usePhotoUrl(r.photoCompare?.lastId);
  const [shown, setShown] = useState(!locked);
  const s = useAppState();
  const pFirst = s.photos?.find((p) => p.id === r.photoCompare?.firstId);
  const pLast = s.photos?.find((p) => p.id === r.photoCompare?.lastId);
  return (
    <div className={'rcp-photos' + (shown ? '' : ' veiled')} data-no-tap={shown ? undefined : ''} onClick={() => !shown && setShown(true)}>
      <figure>
        {first ? <img src={first} alt={`Foto vom ${pFirst ? fmtDay(pFirst.date) : ''}`} /> : <div className="ph" />}
        <figcaption>{pFirst ? fmtDay(pFirst.date) : ''}</figcaption>
      </figure>
      {r.photoCompare?.lastId && (
        <figure>
          {last ? <img src={last} alt={`Foto vom ${pLast ? fmtDay(pLast.date) : ''}`} /> : <div className="ph" />}
          <figcaption>{pLast ? fmtDay(pLast.date) : ''}</figcaption>
        </figure>
      )}
      {!shown && <div className="veil-note">Tippen zum Anzeigen</div>}
    </div>
  );
}

function buildPages(r: MonthRecap, locked: boolean, onShare: () => void, onReplay: () => void, summaryRef: RefObject<HTMLDivElement | null>): Page[] {
  const pages: Page[] = [];
  const M = r.monthName;
  pages.push({
    id: 'intro',
    section: 0,
    bg: ['#0e1326', '#2b1631', 'rgba(234,215,168,.45)'],
    render: () => (
      <div className="rcp rcp-intro">
        <div className="rcp-kicker">Dein Rückblick</div>
        <div className="rcp-month">{M}</div>
        <div className="rcp-year num">{r.year}</div>
        <p className="rcp-lead">{r.partial ? 'So läuft dein Monat bisher.' : 'Ein Monat Training. Schau, was du geschafft hast.'}</p>
      </div>
    ),
  });
  if (r.workouts > 0) {
    pages.push({
      id: 'trainings',
      section: 1,
      bg: ['#101a3d', '#0e1326', 'rgba(110,150,255,.4)'],
      render: () => (
        <div className="rcp">
          <div className="rcp-kicker">Du warst</div>
          <div className="rcp-big"><CountUp value={r.workouts} /></div>
          <div className="rcp-unit">{r.workouts === 1 ? 'Mal im Gym' : 'Mal im Gym'}</div>
          <div className="rcp-facts">
            <div><b className="num">{r.trainingDays}</b><span>Trainingstage</span></div>
            <div><b className="num">{fmtMinutes(r.totalMinutes)}</b><span>Trainingszeit</span></div>
          </div>
        </div>
      ),
    });
    const cmp = volumeComparison(r.volumeKg);
    pages.push({
      id: 'volume',
      section: 1,
      bg: ['#2b1631', '#120c22', 'rgba(255,140,120,.35)'],
      render: () => (
        <div className="rcp">
          <div className="rcp-kicker">Bewegt hast du</div>
          <div className="rcp-big"><CountUp value={r.volumeKg} ms={1700} /></div>
          <div className="rcp-unit">Kilo</div>
          {cmp && <p className="rcp-lead">Das ist {cmp}.</p>}
          <div className="rcp-facts">
            <div><b className="num">{fmtInt(r.sets)}</b><span>Arbeitssätze</span></div>
            <div><b className="num">{fmtInt(r.reps)}</b><span>Wiederholungen</span></div>
          </div>
        </div>
      ),
    });
  }
  if (r.favorite) {
    const f = r.favorite;
    pages.push({
      id: 'favorite',
      section: 1,
      bg: ['#0f2a33', '#0e1326', 'rgba(80,220,200,.32)'],
      render: () => (
        <div className="rcp">
          <div className="rcp-kicker">Deine Nummer eins</div>
          <div className="rcp-name">{f.name}</div>
          <div className="rcp-big sm"><CountUp value={f.sets} /></div>
          <div className="rcp-unit">Arbeitssätze in diesem Monat</div>
        </div>
      ),
    });
  }
  if (r.improvement) {
    const im = r.improvement;
    pages.push({
      id: 'improvement',
      section: 1,
      bg: ['#2a2210', '#0e1326', 'rgba(234,215,168,.5)'],
      render: () => (
        <div className="rcp">
          <div className="rcp-kicker">Am meisten zugelegt</div>
          <div className="rcp-name">{im.name}</div>
          <div className="rcp-big"><span className="plus">+</span><CountUp value={im.gainKg} format={(n) => fmtKg(n, 1)} /></div>
          <div className="rcp-unit">kg geschätztes Maximum</div>
          <p className="rcp-lead">
            {fmtKg(im.fromKg)} kg <span className="arrow">→</span> {fmtKg(im.toKg)} kg, das sind {Math.round(im.gainPct * 100)} % mehr{im.firstTime ? ' seit deinem ersten Training damit' : ' als dein bester Wert davor'}.
          </p>
        </div>
      ),
    });
  }
  if (r.rankUps.length) {
    const ups = r.rankUps.slice(0, 3);
    pages.push({
      id: 'rankups',
      section: 2,
      bg: ['#24123d', '#0e1326', tierRgba(ups[0].to.tier.glow, 0.5)],
      render: () => (
        <div className="rcp">
          <div className="rcp-kicker">Aufgestiegen</div>
          <div className="rcp-big sm"><CountUp value={r.rankUpSteps} /></div>
          <div className="rcp-unit">{r.rankUpSteps === 1 ? 'Rang-Aufstieg' : 'Rang-Aufstiege'}</div>
          <ul className="rcp-ups">
            {ups.map((u, i) => (
              <li key={u.exerciseId} style={{ ['--d' as string]: `${0.35 + i * 0.18}s` }}>
                <RankBadge info={u.to} size={58} ornate />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="n">{u.name}</div>
                  <div className="t">{u.from ? <>{u.from.label} <span className="arrow">→</span> </> : 'neu: '}<b style={{ color: u.to.tier.glow }}>{u.to.label}</b></div>
                </div>
                {u.from && <span className="up">+{u.steps}</span>}
              </li>
            ))}
          </ul>
        </div>
      ),
    });
  }
  if (r.top) {
    const t = r.top;
    pages.push({
      id: 'top',
      section: 2,
      bg: [tierRgba(t.tier.tier.color, 0.55), '#0e1326', tierRgba(t.tier.tier.glow, 0.55)],
      render: () => (
        <div className="rcp rcp-top">
          <div className="rcp-kicker">Dein stärkster Rang</div>
          <div className="rcp-badge"><RankBadge info={t.tier} size={176} ornate animated /></div>
          <div className="rcp-tier" style={{ color: t.tier.tier.id === 'eisen' ? 'var(--text)' : t.tier.tier.glow }}>{t.tier.label}</div>
          <div className="rcp-name sm">{t.name}</div>
          <div className="rcp-unit"><CountUp value={t.elo} /> Elo</div>
        </div>
      ),
    });
  }
  if (r.bestWeek && r.workouts > 1) {
    const w = r.bestWeek;
    pages.push({
      id: 'week',
      section: 1,
      bg: ['#13233f', '#2b1631', 'rgba(255,190,120,.36)'],
      render: () => (
        <div className="rcp">
          <div className="rcp-kicker">Deine stärkste Woche</div>
          <div className="rcp-big sm"><CountUp value={w.workouts} /></div>
          <div className="rcp-unit">Trainings in der Woche ab {fmtDay(w.start)}</div>
          {r.weekStreak > 0 && (
            <p className="rcp-lead">
              Deine Serie: <b>{r.weekStreak} {r.weekStreak === 1 ? 'Woche' : 'Wochen'}</b> am Stück mit deinem Wochenziel.
            </p>
          )}
        </div>
      ),
    });
  }
  if (r.photoCompare) {
    pages.push({
      id: 'photos',
      section: 1,
      bg: ['#1a1430', '#0b0f22', 'rgba(234,215,168,.3)'],
      render: () => (
        <div className="rcp rcp-photo-page">
          <div className="rcp-kicker">Dein Weg im {M}</div>
          <PhotoPair r={r} locked={locked} />
          <div className="rcp-unit">
            {r.photoDays} {r.photoDays === 1 ? 'Foto-Tag' : 'Foto-Tage'} · Pose {POSE_LABEL[r.photoCompare!.pose] ?? r.photoCompare!.pose}
          </div>
          <p className="rcp-lead small">Dranbleiben zählt. Jedes Foto ist ein Beweis dafür.</p>
        </div>
      ),
    });
  }
  if (r.coins > 0 || r.steps) {
    pages.push({
      id: 'extras',
      section: 1,
      bg: ['#2b2410', '#160f22', 'rgba(255,214,120,.4)'],
      render: () => (
        <div className="rcp">
          <div className="rcp-kicker">Nebenbei gesammelt</div>
          {r.coins > 0 && (
            <>
              <div className="rcp-big sm"><CountUp value={r.coins} /></div>
              <div className="rcp-unit">Coins verdient</div>
            </>
          )}
          {r.steps && (
            <div className="rcp-facts">
              <div><b className="num">{fmtInt(r.steps.total)}</b><span>Schritte</span></div>
              <div><b className="num">{r.steps.goalDays}</b><span>Tage mit Schrittziel</span></div>
            </div>
          )}
        </div>
      ),
    });
  }
  pages.push({
    id: 'summary',
    section: 3,
    bg: ['#0e1326', '#2b1631', 'rgba(234,215,168,.5)'],
    render: () => (
      <div className="rcp rcp-summary" ref={summaryRef}>
        <div className="rcp-kicker">Das war dein {M}</div>
        {r.top && <div className="rcp-badge sm"><RankBadge info={r.top.tier} size={120} ornate /></div>}
        <div className="rcp-grid">
          <div><b className="num">{r.workouts}</b><span>Trainings</span></div>
          <div><b className="num">{fmtInt(r.volumeKg)}</b><span>Kilo bewegt</span></div>
          <div><b className="num">{r.rankUpSteps}</b><span>{r.rankUpSteps === 1 ? 'Aufstieg' : 'Aufstiege'}</span></div>
          <div><b className="num">{r.top ? r.top.tier.label : '–'}</b><span>höchster Rang</span></div>
        </div>
        <p className="rcp-lead small">{r.partial ? 'Der Monat läuft noch. Da geht noch was.' : 'Auf den nächsten Monat. Gleiche Konsequenz, neue Bestwerte.'}</p>
        <div className="rcp-actions" data-no-tap="">
          <button className="btn primary" onClick={onShare} data-testid="recap-share"><Icon name="share" /> Als Bild teilen</button>
          <button className="btn" onClick={onReplay}><Icon name="play" /> Nochmal</button>
        </div>
      </div>
    ),
  });
  return pages;
}

// ---------------------------------------------------------------- Teilen (Bild 1080 × 1920, ohne Fotos)
const SERIF = "ui-serif, 'New York', Georgia, 'Times New Roman', serif";
const SANS = "-apple-system, system-ui, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

async function svgImage(svg: SVGSVGElement, size: number): Promise<HTMLImageElement | null> {
  try {
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const vb = (clone.getAttribute('viewBox') ?? '0 0 120 124').split(/\s+/).map(Number);
    const pad = vb[2] * 0.08;
    clone.setAttribute('viewBox', `${vb[0] - pad} ${vb[1] - pad} ${vb[2] + 2 * pad} ${vb[3] + 2 * pad}`);
    clone.setAttribute('width', String(size));
    clone.setAttribute('height', String(Math.round((size * (vb[3] + 2 * pad)) / (vb[2] + 2 * pad))));
    clone.removeAttribute('class');
    clone.removeAttribute('style');
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
    await img.decode();
    return img;
  } catch {
    return null;
  }
}

export async function renderRecapShare(r: MonthRecap, badge: SVGSVGElement | null): Promise<Blob> {
  const W = 1080;
  const H = 1920;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0E1326');
  bg.addColorStop(1, '#2B1631');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  const glow = r.top ? r.top.tier.tier.glow : '#EAD7A8';
  const rg = g.createRadialGradient(W / 2, 640, 60, W / 2, 640, 760);
  rg.addColorStop(0, tierRgba(glow, 0.38));
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(234,215,168,0.5)';
  g.lineWidth = 2;
  rr(g, 40, 40, W - 80, H - 80, 48);
  g.stroke();
  g.textAlign = 'center';
  g.fillStyle = '#EAD7A8';
  g.font = `600 40px ${SERIF}`;
  g.fillText('LiftRank', W / 2, 150);
  g.fillStyle = 'rgba(245,238,223,0.7)';
  g.font = `500 40px ${SANS}`;
  g.fillText(r.partial ? 'Mein Monat bisher' : 'Mein Monat', W / 2, 250);
  g.fillStyle = '#F5EEDF';
  g.font = `600 150px ${SERIF}`;
  g.fillText(r.monthName, W / 2, 400);
  g.font = `500 44px ${SANS}`;
  g.fillStyle = 'rgba(245,238,223,0.6)';
  g.fillText(String(r.year), W / 2, 470);
  const img = badge ? await svgImage(badge, 440) : null;
  if (img) g.drawImage(img, (W - img.width) / 2, 520, img.width, img.height);
  if (r.top) {
    g.fillStyle = r.top.tier.tier.id === 'eisen' ? '#F5EEDF' : r.top.tier.tier.glow;
    g.font = `600 64px ${SERIF}`;
    g.fillText(r.top.tier.label, W / 2, 1060);
    g.fillStyle = 'rgba(245,238,223,0.75)';
    g.font = `500 34px ${SANS}`;
    g.fillText(r.top.name.length > 42 ? r.top.name.slice(0, 40) + ' …' : r.top.name, W / 2, 1112);
  }
  const cells: [string, string][] = [
    [String(r.workouts), 'Trainings'],
    [fmtInt(r.volumeKg), 'Kilo bewegt'],
    [String(r.rankUpSteps), r.rankUpSteps === 1 ? 'Rang-Aufstieg' : 'Rang-Aufstiege'],
    [r.weekStreak ? `${r.weekStreak}` : String(r.trainingDays), r.weekStreak ? (r.weekStreak === 1 ? 'Woche Serie' : 'Wochen Serie') : 'Trainingstage'],
  ];
  const cw = 420;
  const ch = 220;
  cells.forEach(([v, l], i) => {
    const x = W / 2 - cw - 20 + (i % 2) * (cw + 40);
    const y = 1250 + Math.floor(i / 2) * (ch + 36);
    g.fillStyle = 'rgba(255,248,235,0.06)';
    rr(g, x, y, cw, ch, 32);
    g.fill();
    g.strokeStyle = 'rgba(234,215,168,0.28)';
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = '#F5EEDF';
    g.font = `600 ${v.length > 6 ? 70 : 88}px ${SERIF}`;
    g.fillText(v, x + cw / 2, y + 120);
    g.fillStyle = 'rgba(245,238,223,0.65)';
    g.font = `500 32px ${SANS}`;
    g.fillText(l, x + cw / 2, y + 176);
  });
  return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Bild fehlgeschlagen'))), 'image/png'));
}

// ---------------------------------------------------------------- Bildschirm
function RecapView({ month }: { month: string }) {
  const s = useAppState();
  const recap = useMemo(() => buildMonthRecap({ ...inputFrom(s, Date.now()), month }), [month, s.workouts, s.photos, s.wallet.history, s.steps, s.exercises, s.equipment]);
  const [idx, setIdx] = useState(0);
  const [held, setHeld] = useState(false);
  const [music, setMusic] = useState(() => musicPref() && musicStartedFor === month);
  const summaryRef = useRef<HTMLDivElement | null>(null);
  const barRef = useRef<HTMLSpanElement | null>(null);
  const elapsed = useRef(0);
  const press = useRef<{ t: number; x: number; y: number; timer: ReturnType<typeof setTimeout> | null; hold: boolean } | null>(null);

  const share = async () => {
    if (!recap) return;
    haptic('tap');
    try {
      const svg = summaryRef.current?.querySelector<SVGSVGElement>('.rcp-badge svg') ?? null;
      const blob = await renderRecapShare(recap, svg);
      await saveFile(`liftrank-rueckblick-${month}.png`, blob, 'image/png');
    } catch {
      toast('Bild konnte nicht erstellt werden');
    }
  };
  const replay = () => {
    elapsed.current = 0;
    setIdx(0);
  };
  const pages = useMemo(() => (recap ? buildPages(recap, s.photoSettings?.lock !== false, share, replay, summaryRef) : []), [recap, s.photoSettings?.lock]);
  const last = pages.length - 1;
  const page = pages[Math.min(idx, last)];

  useEffect(() => {
    if (page) setRecapSection(page.section);
    elapsed.current = 0;
  }, [idx, page?.id]);

  useEffect(() => markSeen(month), [month]);

  // Fortschritt + automatisches Weiterblättern (zeitbasiert, pausiert beim Festhalten)
  useEffect(() => {
    if (!pages.length) return;
    let raf = 0;
    let prev = performance.now();
    const loop = (t: number) => {
      const dt = t - prev;
      prev = t;
      if (!held && idx < last && document.visibilityState === 'visible') elapsed.current += dt;
      const k = idx >= last ? 1 : Math.min(1, elapsed.current / PAGE_MS);
      if (barRef.current) barRef.current.style.transform = `scaleX(${k})`;
      if (k >= 1 && idx < last) {
        elapsed.current = 0;
        setIdx((i) => Math.min(last, i + 1));
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [idx, held, last, pages.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRecap();
      if (e.key === 'ArrowRight') setIdx((i) => Math.min(last, i + 1));
      if (e.key === 'ArrowLeft') setIdx((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [last]);

  if (!recap || !page) {
    return (
      <div className="recap" role="dialog" aria-modal="true" aria-label="Monatsrückblick">
        <div className="rcp rcp-intro"><div className="rcp-kicker">Noch kein Rückblick</div><p className="rcp-lead">In diesem Monat gibt es noch keine Trainings oder Fotos.</p><button className="btn" onClick={closeRecap}>Schließen</button></div>
      </div>
    );
  }

  const ensureMusic = () => {
    // Erstes Tippen startet die Musik, falls sie beim Öffnen (ohne Nutzer-Geste) noch nicht starten durfte
    if (musicPref() && musicStartedFor !== month) {
      startRecapMusic(recap.seed);
      setRecapSection(page.section);
      musicStartedFor = month;
      setMusic(true);
    }
  };

  const onDown = (e: RPointerEvent) => {
    if ((e.target as HTMLElement).closest('button, a, input, [data-no-tap]')) return;
    const p = { t: performance.now(), x: e.clientX, y: e.clientY, timer: null as ReturnType<typeof setTimeout> | null, hold: false };
    p.timer = setTimeout(() => {
      p.hold = true;
      setHeld(true);
    }, HOLD_MS);
    press.current = p;
  };
  const onUp = (e: RPointerEvent) => {
    const p = press.current;
    press.current = null;
    if (!p) return;
    if (p.timer) clearTimeout(p.timer);
    ensureMusic();
    if (p.hold) {
      setHeld(false);
      return;
    }
    const dy = e.clientY - p.y;
    const dx = e.clientX - p.x;
    if (dy > 90 && Math.abs(dy) > Math.abs(dx)) return closeRecap();
    const w = (e.currentTarget as HTMLElement).clientWidth || window.innerWidth;
    elapsed.current = 0;
    if (p.x < w * 0.3) setIdx((i) => Math.max(0, i - 1));
    else setIdx((i) => Math.min(last, i + 1));
  };
  const onCancel = () => {
    const p = press.current;
    press.current = null;
    if (p?.timer) clearTimeout(p.timer);
    setHeld(false);
  };

  const toggleMusic = () => {
    haptic('tap', null);
    if (music && isMusicPlaying()) {
      pauseRecapMusic();
      setMusicPref(false);
      setMusic(false);
    } else {
      setMusicPref(true);
      if (musicStartedFor === month) resumeRecapMusic();
      else {
        startRecapMusic(recap.seed);
        setRecapSection(page.section);
        musicStartedFor = month;
      }
      setMusic(true);
    }
  };

  const [b1, b2, glow] = page.bg;
  return (
    <div
      className={'recap' + (held ? ' held' : '')}
      role="dialog"
      aria-modal="true"
      aria-label={`Monatsrückblick ${recap.monthName}`}
      data-page={page.id}
      data-music={music ? 'on' : 'off'}
      data-testid="recap"
      style={{ ['--b1' as string]: b1, ['--b2' as string]: b2, ['--glow' as string]: glow }}
      onPointerDown={onDown}
      onPointerUp={onUp}
      onPointerCancel={onCancel}
    >
      <div className="recap-bg" aria-hidden="true" />
      <div className="recap-grain" aria-hidden="true" />
      <div className="recap-bars" aria-hidden="true">
        {pages.map((p, i) => (
          <i key={p.id} className={i < idx ? 'done' : ''}>{i === idx && <span ref={barRef} />}</i>
        ))}
      </div>
      <div className="recap-top">
        <span className="recap-title">{recap.monthName}{recap.partial ? ' bisher' : ''}</span>
        <button className={'recap-icon' + (music ? ' on' : '')} onClick={toggleMusic} aria-label={music ? 'Musik aus' : 'Musik an'} aria-pressed={music} data-testid="recap-music">
          <NoteIcon size={20} />
          {!music && <i className="slash" aria-hidden="true" />}
        </button>
        <button className="recap-icon" onClick={closeRecap} aria-label="Rückblick schließen" data-testid="recap-close"><Icon name="x" /></button>
      </div>
      <div className="recap-stage" key={page.id} aria-live="polite">
        {page.render()}
      </div>
      {idx === 0 && <div className="recap-hint" aria-hidden="true">Tippe rechts für weiter</div>}
      <div className="sr-only">Seite {idx + 1} von {pages.length}</div>
    </div>
  );
}

/** Einmal in App.tsx einsetzen. Hört auf openRecap() und das Ereignis „liftrank:recap“. */
export function RecapHost() {
  const month = useSyncExternalStore(subscribe, () => openMonth, () => openMonth);
  useEffect(() => {
    const on = (e: Event) => {
      const m = (e as CustomEvent<{ month?: string }>).detail?.month;
      openRecap(m ?? monthOf(Date.now()));
    };
    window.addEventListener('liftrank:recap', on);
    return () => window.removeEventListener('liftrank:recap', on);
  }, []);
  useEffect(() => () => stopRecapMusic(0), []);
  if (!month) return null;
  return createPortal(<RecapView key={month} month={month} />, document.body);
}

/** Karte für die Startseite: am 1.–14. eines Monats für den abgeschlossenen Vormonat. */
export function RecapEntryCard() {
  const s = useAppState();
  const avail = useMemo(() => recapAvailable(inputFrom(s, Date.now())), [s.workouts, s.photos]);
  if (!avail) return null;
  const name = new Date(avail.month + '-15T12:00:00').toLocaleDateString('de-DE', { month: 'long' });
  const seen = seenMonths().includes(avail.month);
  return (
    <button className="recap-card" onClick={() => { haptic('success', null); openRecap(avail.month); }} data-testid="recap-card">
      <span className="rc-glow" aria-hidden="true" />
      <span className="rc-text">
        <span className="rc-k">{seen ? 'Nochmal ansehen' : 'Neu'}</span>
        <span className="rc-h">Dein {name} ist da</span>
        <span className="rc-s">Trainings, Bestwerte und Rang-Aufstiege – mit eigenem Soundtrack.</span>
      </span>
      <span className="rc-play" aria-hidden="true"><Icon name="play" /></span>
    </button>
  );
}

/** Kleiner Knopf (z. B. im Verlauf): Rückblick für den laufenden Monat („bisher“) oder einen bestimmten Monat. */
export function RecapLink({ month, className = 'btn block' }: { month?: string; className?: string }) {
  const m = month ?? monthOf(Date.now());
  const label = new Date(m + '-15T12:00:00').toLocaleDateString('de-DE', { month: 'long' });
  return (
    <button className={className} onClick={() => openRecap(m)} data-testid="recap-link">
      <Icon name="play" /> Rückblick {label}{m === monthOf(Date.now()) ? ' bisher' : ''}
    </button>
  );
}
