import { Flame, flameStage } from './Flame';
import { useEffect, useRef, useState } from 'react';
import { claimDaily, useAppState } from '../../app/store';
import { claimStatus, MAX_FREEZES, nextMilestone, previewClaim, weekStrip } from '../../rewards/schedule';
import { todayStr } from '../format';
import { Icon } from '../icons';
import { haptic, Sheet, toast, useNow } from './kit';
import { CoinIcon } from './Coins';

/** Fliegende Coins vom Knopf zur Coin-Anzeige. */
function flyCoins(from: DOMRect, amount: number) {
  const target = document.querySelector('[data-coin-target]')?.getBoundingClientRect();
  if (!target || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const n = Math.min(10, 4 + Math.round(amount / 25));
  for (let i = 0; i < n; i++) {
    const el = document.createElement('div');
    el.className = 'coin-fly';
    const x = from.left + from.width / 2 - 12 + (Math.random() - 0.5) * 60;
    const y = from.top + from.height / 2 - 12;
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    el.style.setProperty('--dx', target.left + 14 - x + 'px');
    el.style.setProperty('--dy', target.top + 4 - y + 'px');
    el.style.animationDelay = i * 55 + 'ms';
    el.innerHTML =
      '<svg width="24" height="24" viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="#f0c45a"/><circle cx="20" cy="20" r="14" fill="#d9a43a" stroke="#8a5d12" stroke-opacity=".5"/></svg>';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1100 + i * 55);
  }
  setTimeout(() => {
    const pill = document.querySelector('[data-coin-target]');
    pill?.classList.remove('bump');
    void (pill as HTMLElement | null)?.offsetWidth;
    pill?.classList.add('bump');
  }, 800);
}

/** Tägliche Login-Belohnung: öffnet sich einmal pro Tag automatisch. */
export function DailyReward() {
  const s = useAppState();
  const now = useNow(60_000);
  const today = todayStr(new Date(now));
  const status = claimStatus(s.wallet, today);
  const [open, setOpen] = useState(false);
  const shownFor = useRef<string | null>(null);
  const btn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (status === 'available' && shownFor.current !== today) {
      shownFor.current = today;
      const t = setTimeout(() => setOpen(true), 900);
      return () => clearTimeout(t);
    }
  }, [status, today]);
  useEffect(() => {
    const on = () => setOpen(true);
    window.addEventListener('liftrank:reward', on);
    return () => window.removeEventListener('liftrank:reward', on);
  }, []);

  const p = previewClaim(s.wallet, today);
  const day = p?.day ?? s.wallet.streak;
  const strip = weekStrip(day);
  const ms = nextMilestone(day);

  const claim = () => {
    const r = claimDaily(today);
    if (!r) return setOpen(false);
    haptic('success', 'coin');
    if (btn.current) flyCoins(btn.current.getBoundingClientRect(), r.reward.amount);
    toast(`+${r.reward.amount} Coins`);
    setTimeout(() => setOpen(false), 650);
  };

  return (
    <Sheet open={open && !!p} onClose={() => setOpen(false)}>
      {p && (
        <div className="stack center" style={{ gap: 14 }} data-testid="daily-reward">
          <div className="muted small" style={{ marginTop: 6 }}>
            {p.broken ? 'Deine Streak ist gerissen – neuer Anlauf.' : p.freezesUsed ? `Streak-Schutz hat ${p.freezesUsed} Tag${p.freezesUsed > 1 ? 'e' : ''} gerettet.` : 'Deine Login-Streak'}
          </div>
          <div className="reward-flame" aria-hidden="true"><Flame value={p.day} size={86} /></div>
          <div className="serif gold-text" style={{ fontSize: 46, lineHeight: 1, fontWeight: 500 }}>Tag {p.day}</div>
          <div className="tiny muted" style={{ marginTop: -8 }}>Flamme: {flameStage(p.day).name}{flameStage(p.day).next != null ? ` · nächste Stufe an Tag ${flameStage(p.day).next}` : ''}</div>
          <div className="row" style={{ justifyContent: 'center', gap: 12, margin: '6px 0' }}>
            <span className="halo" style={{ ['--h' as string]: 'rgba(240,196,90,.9)' }}>
              <CoinIcon size={64} />
            </span>
            <span className="reward-amount num">+{p.reward.amount}</span>
          </div>
          {p.reward.kind !== 'daily' && <div className="chip accent" style={{ alignSelf: 'center' }}>{p.reward.label}</div>}
          <div className="row" style={{ gap: 6 }}>
            {strip.map((r) => (
              <div key={r.day} className={'reward-day' + (r.day < p.day ? ' done' : '') + (r.day === p.day ? ' today' : '') + (r.kind !== 'daily' ? ' big' : '')}>
                <span>{r.day}</span>
                {r.day < p.day ? <Icon name="check" size={16} /> : <CoinIcon size={16} />}
                <b className="num">{r.amount}</b>
              </div>
            ))}
          </div>
          <div className="small muted">
            Noch {ms.day - p.day} Tag{ms.day - p.day === 1 ? '' : 'e'} bis zum {ms.label}: <b style={{ color: 'var(--text)' }}>{ms.amount} Coins</b>
          </div>
          <div className="grid2">
            <div className="kpi"><div className="v">{Math.max(s.wallet.bestStreak, p.day)}</div><div className="l">Beste Streak</div></div>
            <div className="kpi"><div className="v">{s.wallet.freezes - p.freezesUsed}/{MAX_FREEZES}</div><div className="l">Streak-Schutz</div></div>
          </div>
          <button ref={btn} className="btn primary block" onClick={claim} data-testid="claim">
            <CoinIcon size={22} /> Abholen
          </button>
        </div>
      )}
    </Sheet>
  );
}
