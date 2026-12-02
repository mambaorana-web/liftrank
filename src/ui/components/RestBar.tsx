import { useEffect, useRef } from 'react';
import { setRest, useAppState } from '../../app/store';
import { fmtClock } from '../format';
import { haptic, useNow } from './kit';

function beep() {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.4);
    setTimeout(() => ctx.close(), 600);
  } catch {
    /* kein Audio */
  }
}

/** Pausentimer: zeitstempelbasiert, läuft also auch weiter, wenn die App kurz im Hintergrund war. */
export function RestBar() {
  const { rest } = useAppState();
  const now = useNow(250, !!rest);
  const fired = useRef<number | null>(null);
  const left = rest ? rest.endsAt - now : 0;
  useEffect(() => {
    if (!rest) return;
    if (left <= 0 && fired.current !== rest.endsAt) {
      fired.current = rest.endsAt;
      haptic('success');
      beep();
      const t = setTimeout(() => setRest(null), 2500);
      return () => clearTimeout(t);
    }
  }, [rest, left]);
  if (!rest) return null;
  const pct = Math.max(0, Math.min(100, (left / (rest.duration * 1000)) * 100));
  return (
    <div className="rest-bar" role="timer" aria-live="polite">
      <div>
        <div className="muted tiny" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em' }}>{left > 0 ? 'Pause' : 'Los geht’s!'}</div>
        <div className="t num" style={{ color: left > 0 ? 'var(--text)' : 'var(--accent)' }}>{fmtClock(left)}</div>
      </div>
      <div style={{ flex: 1 }} />
      <button className="btn sm" onClick={() => setRest({ ...rest, endsAt: rest.endsAt - 15000, duration: Math.max(15, rest.duration - 15) })}>−15</button>
      <button className="btn sm" onClick={() => setRest({ ...rest, endsAt: rest.endsAt + 15000, duration: rest.duration + 15 })}>+15</button>
      <button className="btn sm primary" onClick={() => setRest(null)}>Weiter</button>
      <span className="fill" style={{ width: pct + '%' }} />
    </div>
  );
}
