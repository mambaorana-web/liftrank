import { nativeHaptic } from '../../native/bridge';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Confidence } from '../../data/types';
import { Icon } from '../icons';
import { play, type SoundName } from '../sound';

// ---------------------------------------------------------------- Haptik
/** Vibration nur, wo verfügbar (iOS Safari unterstützt die Vibration-API nicht). */
export function haptic(kind: 'tap' | 'success' | 'warn' = 'tap', sound?: SoundName | null) {
  if (sound !== null) play(sound ?? (kind === 'tap' ? 'tick' : kind));
  // In der App-Store-Version: echte Taptic Engine
  if (nativeHaptic(kind)) return;
  try {
    const nav = navigator as Navigator & { vibrate?: (p: number | number[]) => boolean };
    if (typeof nav.vibrate === 'function') nav.vibrate(kind === 'tap' ? 8 : kind === 'success' ? [12, 40, 18] : [30, 30, 30]);
  } catch {
    /* ignorieren */
  }
}

// ---------------------------------------------------------------- Segmented Control
export function Segmented<T extends string>({ options, value, onChange, label }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label?: string }) {
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  const wrap = useRef<HTMLDivElement>(null);
  const btns = useRef<(HTMLButtonElement | null)[]>([]);
  // Markierung exakt auf den gewählten Knopf legen – die Knöpfe sind je nach Wortlänge unterschiedlich breit
  const [box, setBox] = useState<{ x: number; w: number } | null>(null);
  const [tight, setTight] = useState(false);
  const keys = options.map((o) => o.label).join('|');
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const measure = () => {
      const b = btns.current[idx];
      if (!b) return;
      setBox({ x: b.offsetLeft, w: b.offsetWidth });
      // Passt ein Wort nicht in seinen Knopf (kleines Display), Schrift etwas verkleinern
      setTight((t) => t || btns.current.some((x) => x && x.scrollWidth > x.clientWidth + 1));
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    document.fonts?.ready.then(measure).catch(() => undefined);
    return () => ro?.disconnect();
  }, [idx, keys, tight]);
  return (
    <div ref={wrap} className={'seg' + (tight ? ' tight' : '')} role="radiogroup" aria-label={label}>
      <span
        className="thumb"
        style={box ? { width: box.w, transform: `translateX(${box.x}px)`, left: 0 } : { width: `calc((100% - 8px) / ${options.length})`, transform: `translateX(${idx * 100}%)`, left: 4 }}
      />
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => {
            btns.current[i] = el;
          }}
          role="radio"
          aria-checked={o.value === value}
          className={o.value === value ? 'on' : ''}
          onClick={() => {
            if (o.value !== value) {
              haptic();
              onChange(o.value);
            }
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Switch
export function Switch({ on, onChange, label, desc }: { on: boolean; onChange: (v: boolean) => void; label: string; desc?: string }) {
  return (
    <button className="check" role="switch" aria-checked={on} onClick={() => { haptic(); onChange(!on); }} style={{ width: '100%', textAlign: 'left' }}>
      <span style={{ flex: 1 }}>
        <span style={{ fontWeight: 600 }}>{label}</span>
        {desc && <span className="muted small" style={{ display: 'block' }}>{desc}</span>}
      </span>
      <span className={'switch' + (on ? ' on' : '')} />
    </button>
  );
}

// ---------------------------------------------------------------- Sheet
let openSheets = 0;
/** `tall`: feste Höhe – das Blatt schrumpft nicht, wenn eine Suche weniger Treffer liefert. */
export function Sheet({ open, onClose, title, children, wide, tall }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; wide?: boolean; tall?: boolean }) {
  useEffect(() => {
    if (!open) return;
    openSheets++;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      openSheets--;
      if (openSheets <= 0) document.body.style.overflow = '';
    };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <>
      <div className="backdrop" onClick={onClose} />
      <div className={tall ? 'sheet tall' : 'sheet'} role="dialog" aria-modal="true" style={wide ? { width: 'min(720px, 94vw)' } : undefined}>
        <div className="grab" />
        {title && (
          <div className="spread">
            <h2>{title}</h2>
            <button className="icon-btn" onClick={onClose} aria-label="Schließen">
              <Icon name="x" />
            </button>
          </div>
        )}
        {children}
      </div>
    </>,
    document.body,
  );
}

// ---------------------------------------------------------------- Animierte Zahl
export function AnimatedNumber({ value, duration = 700, format = (n: number) => String(Math.round(n)) }: { value: number; duration?: number; format?: (n: number) => string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  const raf = useRef(0);
  useLayoutEffect(() => {
    const start = performance.now();
    const a = from.current;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce || a === value) {
      setShown(value);
      from.current = value;
      return;
    }
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / duration);
      const e = 1 - Math.pow(1 - k, 3);
      const v = a + (value - a) * e;
      setShown(v);
      from.current = v;
      if (k < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [value, duration]);
  return <span className="num">{format(shown)}</span>;
}

// ---------------------------------------------------------------- Konfidenz
export function ConfidenceChip({ c }: { c: Confidence }) {
  return <span className={'chip ' + c}>{c === 'hoch' ? 'Sicher' : c === 'mittel' ? 'Schätzung' : 'Grob'}</span>;
}

// ---------------------------------------------------------------- Empty
export function Empty({ icon = 'dumbbell', title, children, action }: { icon?: string; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <Icon name={icon} />
      <h3>{title}</h3>
      {children && <div>{children}</div>}
      {action && <div className="mt2">{action}</div>}
    </div>
  );
}

// ---------------------------------------------------------------- Toasts
interface ToastMsg { id: number; text: string; action?: { label: string; run: () => void } }
let toastState: ToastMsg | null = null;
const toastListeners = new Set<() => void>();
let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function toast(text: string, action?: ToastMsg['action'], ms = 3200) {
  toastState = { id: Date.now(), text, action };
  toastListeners.forEach((l) => l());
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastState = null;
    toastListeners.forEach((l) => l());
  }, ms);
}
export function ToastHost() {
  const t = useSyncExternalStore(
    (l) => {
      toastListeners.add(l);
      return () => toastListeners.delete(l);
    },
    () => toastState,
  );
  if (!t) return null;
  // Eigenes Portal in <body>: sonst liegt die Meldung in #root (eigene Ebene) und damit HINTER offenen Fenstern
  return createPortal(
    <div className="toast" role="status" key={t.id}>
      <span>{t.text}</span>
      {t.action && (
        <button
          onClick={() => {
            t.action!.run();
            toastState = null;
            toastListeners.forEach((l) => l());
          }}
        >
          {t.action.label}
        </button>
      )}
    </div>,
    document.body,
  );
}

// ---------------------------------------------------------------- Field
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small className="muted">{hint}</small>}
    </label>
  );
}

/** Zahlenfeld mit deutschem Komma, Stepper-Knöpfen und lokalem Text-State. */
export function NumberField({ value, onChange, step = 1, min, max, suffix, placeholder, ariaLabel }: { value: number | null | undefined; onChange: (v: number | null) => void; step?: number; min?: number; max?: number; suffix?: string; placeholder?: string; ariaLabel?: string }) {
  const [text, setText] = useState(value == null ? '' : String(value).replace('.', ','));
  useEffect(() => {
    const parsed = Number(text.replace(',', '.'));
    if (value == null ? text !== '' : parsed !== value) setText(value == null ? '' : String(value).replace('.', ','));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));
  const bump = (d: number) => {
    haptic();
    const n = clamp(Math.round(((value ?? 0) + d) * 1000) / 1000);
    onChange(n);
  };
  return (
    <div className="numfield">
      <button className="icon-btn press" style={{ background: 'var(--surface-2)' }} onClick={() => bump(-step)} aria-label="Weniger" type="button">
        <Icon name="minus" />
      </button>
      <div className="numfield-box">
        <input
          className="input num"
          style={{ textAlign: 'center', fontWeight: 700, fontSize: 18, paddingLeft: 6, paddingRight: suffix ? 30 : 6, minWidth: 0, width: '100%' }}
          inputMode="decimal"
          aria-label={ariaLabel}
          placeholder={placeholder}
          value={text}
          onChange={(e) => {
            const t = e.target.value.replace(/[^0-9.,-]/g, '');
            setText(t);
            const n = t.trim() === '' ? null : Number(t.replace(',', '.'));
            if (n == null) onChange(null);
            else if (Number.isFinite(n)) onChange(n);
          }}
          onBlur={() => {
            // Eingetippte Werte beim Verlassen auf den erlaubten Bereich begrenzen
            if (value == null || !Number.isFinite(value)) return;
            const c = clamp(value);
            if (c !== value) onChange(c);
          }}
        />
        {suffix && <span className="muted small" style={{ position: 'absolute', right: 12, top: 15, pointerEvents: 'none' }}>{suffix}</span>}
      </div>
      <button className="icon-btn press" style={{ background: 'var(--surface-2)' }} onClick={() => bump(step)} aria-label="Mehr" type="button">
        <Icon name="plus" />
      </button>
    </div>
  );
}

export function useNow(intervalMs = 1000, active = true): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    const vis = () => setNow(Date.now());
    document.addEventListener('visibilitychange', vis);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [intervalMs, active]);
  return now;
}
