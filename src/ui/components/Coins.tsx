import { useId } from 'react';
import { useAppState } from '../../app/store';
import { AnimatedNumber, haptic } from './kit';

export const openShop = (tab?: string) => window.dispatchEvent(new CustomEvent('liftrank:shop', { detail: tab }));
export const openReward = () => window.dispatchEvent(new Event('liftrank:reward'));

/** Coin-Symbol – immer Gold, unabhängig vom Design. */
export function CoinIcon({ size = 22 }: { size?: number }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <defs>
        <linearGradient id={`c${id}`} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#fff3c9" />
          <stop offset="0.45" stopColor="#f0c45a" />
          <stop offset="1" stopColor="#a8741c" />
        </linearGradient>
        <linearGradient id={`d${id}`} x1="0" y1="1" x2="0.4" y2="0">
          <stop offset="0" stopColor="#ffe9a8" />
          <stop offset="1" stopColor="#c8901f" />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="19" fill={`url(#c${id})`} />
      <circle cx="20" cy="20" r="14.5" fill={`url(#d${id})`} stroke="#8a5d12" strokeOpacity=".45" strokeWidth="1.2" />
      <path d="M12.5 22.5 20 16l7.5 6.5" fill="none" stroke="#7a4f0c" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12.5 27.5 20 21l7.5 6.5" fill="none" stroke="#7a4f0c" strokeOpacity=".5" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 13a14 14 0 0 1 10-7" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function CoinPill() {
  const { wallet } = useAppState();
  return (
    <button
      className="coin-pill"
      data-coin-target
      data-testid="coin-pill"
      onClick={() => {
        haptic();
        openShop();
      }}
      aria-label={`${wallet.coins} Coins – Coin-Shop öffnen`}
    >
      <CoinIcon size={26} />
      <AnimatedNumber value={wallet.coins} />
    </button>
  );
}
