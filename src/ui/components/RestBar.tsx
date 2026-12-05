import { useEffect, useRef } from 'react';
import { setRest, useAppState } from '../../app/store';
import { fmtClock } from '../format';
import { haptic, useNow } from './kit';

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
      haptic('success', 'timer');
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
