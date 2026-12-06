/**
 * LiftRank-Klänge – komplett live synthetisiert (Web Audio), keine fremden Audiodateien.
 * Klangidee „Metall und Gold“: Hantelscheiben-Klirren, warme Glocken, ein tiefer Kino-Schlag beim Rang-Aufstieg.
 * Abschaltbar unter Profil → Töne. iOS: Der Stumm-Schalter des iPhones schaltet sie mit aus.
 */
import { setAmbientAudio } from './audioSession';

export type SoundName = 'tick' | 'check' | 'success' | 'warn' | 'coin' | 'pr' | 'rankUp' | 'flame' | 'timer' | 'steps' | 'unlock' | 'flip';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = true;
let noiseBuf: AudioBuffer | null = null;

export function setSoundEnabled(on: boolean) {
  enabled = on;
}
export function soundEnabled() {
  return enabled;
}

function audio(): AudioContext | null {
  if (!enabled || typeof window === 'undefined') return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      // Über laufende Musik (z. B. aus einer Musik-App) legen statt sie anzuhalten – siehe audioSession.ts
      setAmbientAudio();
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.55;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      master.connect(comp).connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function noise(c: AudioContext): AudioBuffer {
  if (noiseBuf && noiseBuf.sampleRate === c.sampleRate) return noiseBuf;
  const b = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const d = b.getChannelData(0);
  let seed = 7;
  for (let i = 0; i < d.length; i++) {
    seed = (seed * 16807) % 2147483647;
    d[i] = (seed / 2147483647) * 2 - 1;
  }
  noiseBuf = b;
  return b;
}

/** Hüllkurve: schneller Anstieg, exponentielles Ausklingen */
function env(c: AudioContext, g: GainNode, t: number, peak: number, attack: number, decay: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function tone(c: AudioContext, freq: number, t: number, opts: { type?: OscillatorType; peak?: number; attack?: number; decay?: number; detune?: number; to?: number; dest?: AudioNode } = {}) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = opts.type ?? 'sine';
  o.frequency.setValueAtTime(freq, t);
  if (opts.to) o.frequency.exponentialRampToValueAtTime(opts.to, t + (opts.attack ?? 0.005) + (opts.decay ?? 0.3));
  if (opts.detune) o.detune.value = opts.detune;
  env(c, g, t, opts.peak ?? 0.2, opts.attack ?? 0.005, opts.decay ?? 0.3);
  o.connect(g).connect(opts.dest ?? master!);
  o.start(t);
  o.stop(t + (opts.attack ?? 0.005) + (opts.decay ?? 0.3) + 0.05);
}

function burst(c: AudioContext, t: number, opts: { freq: number; q?: number; peak?: number; decay?: number; type?: BiquadFilterType; sweepTo?: number; attack?: number }) {
  const src = c.createBufferSource();
  src.buffer = noise(c);
  const f = c.createBiquadFilter();
  f.type = opts.type ?? 'bandpass';
  f.frequency.setValueAtTime(opts.freq, t);
  if (opts.sweepTo) f.frequency.exponentialRampToValueAtTime(opts.sweepTo, t + (opts.attack ?? 0.005) + (opts.decay ?? 0.1));
  f.Q.value = opts.q ?? 1;
  const g = c.createGain();
  env(c, g, t, opts.peak ?? 0.2, opts.attack ?? 0.003, opts.decay ?? 0.1);
  src.connect(f).connect(g).connect(master!);
  src.start(t, Math.random() * 0.5);
  src.stop(t + (opts.attack ?? 0.003) + (opts.decay ?? 0.1) + 0.05);
}

/** Glocke aus unharmonischen Teiltönen (klingt nach Metall statt nach Piepser) */
function bell(c: AudioContext, f: number, t: number, peak = 0.12, decay = 1.2) {
  [1, 2.76, 5.4, 8.93].forEach((m, i) => tone(c, f * m, t, { peak: peak / (i + 1.3), decay: decay / (1 + i * 0.6), attack: 0.002 }));
}

const N = (semis: number) => 440 * Math.pow(2, semis / 12);

let lastTick = 0;
export function play(name: SoundName) {
  const c = audio();
  if (!c || !master) return;
  const t = c.currentTime + 0.01;
  switch (name) {
    case 'tick': {
      if (performance.now() - lastTick < 60) return;
      lastTick = performance.now();
      burst(c, t, { freq: 3800, q: 6, peak: 0.07, decay: 0.025 });
      tone(c, 1900, t, { peak: 0.025, decay: 0.03 });
      break;
    }
    case 'check': {
      // Scheibe auf Scheibe: metallisches Klirren + tiefer Anschlag
      tone(c, 95, t, { peak: 0.28, decay: 0.16, to: 55 });
      burst(c, t, { freq: 2600, q: 3, peak: 0.12, decay: 0.06 });
      bell(c, N(15), t + 0.012, 0.07, 0.45);
      tone(c, N(22), t + 0.07, { type: 'triangle', peak: 0.06, decay: 0.25 });
      break;
    }
    case 'flip':
      burst(c, t, { freq: 900, sweepTo: 3200, q: 1.2, peak: 0.07, attack: 0.08, decay: 0.16 });
      tone(c, N(7), t + 0.18, { type: 'triangle', peak: 0.04, decay: 0.12 });
      break;
    case 'success':
      tone(c, N(19), t, { type: 'triangle', peak: 0.1, decay: 0.22 });
      tone(c, N(26), t + 0.09, { type: 'triangle', peak: 0.1, decay: 0.4 });
      break;
    case 'warn':
      tone(c, 150, t, { type: 'square', peak: 0.05, decay: 0.09 });
      tone(c, 120, t + 0.12, { type: 'square', peak: 0.05, decay: 0.12 });
      break;
    case 'coin':
      tone(c, N(26), t, { type: 'square', peak: 0.05, decay: 0.08 });
      tone(c, N(31), t + 0.075, { type: 'square', peak: 0.05, decay: 0.35 });
      bell(c, N(31), t + 0.075, 0.05, 0.6);
      break;
    case 'unlock':
      [0, 4, 7, 12].forEach((s, i) => bell(c, N(15 + s), t + i * 0.07, 0.07, 0.9));
      burst(c, t, { freq: 800, sweepTo: 7000, q: 0.8, peak: 0.05, attack: 0.25, decay: 0.2, type: 'highpass' });
      break;
    case 'pr':
      [0, 4, 7, 11, 14].forEach((s, i) => tone(c, N(12 + s), t + i * 0.065, { type: 'triangle', peak: 0.09, decay: 0.5 }));
      bell(c, N(26), t + 0.33, 0.08, 1.4);
      break;
    case 'steps':
      [0, 5, 9, 12].forEach((s, i) => tone(c, N(10 + s), t + i * 0.09, { type: 'sine', peak: 0.1, decay: 0.45 }));
      break;
    case 'timer':
      bell(c, N(14), t, 0.13, 1.1);
      bell(c, N(14), t + 0.32, 0.11, 1.1);
      bell(c, N(21), t + 0.64, 0.13, 1.6);
      break;
    case 'flame': {
      burst(c, t, { freq: 300, sweepTo: 2600, q: 0.7, peak: 0.16, attack: 0.35, decay: 0.6, type: 'bandpass' });
      for (let i = 0; i < 9; i++) burst(c, t + 0.15 + Math.random() * 0.8, { freq: 3000 + Math.random() * 3000, q: 8, peak: 0.04, decay: 0.02 });
      tone(c, 70, t + 0.3, { peak: 0.18, decay: 0.7, to: 45 });
      break;
    }
    case 'rankUp': {
      // 1) Riser 2) Kino-Schlag 3) goldener Dur-Akkord mit Glocken
      burst(c, t, { freq: 300, sweepTo: 8000, q: 0.9, peak: 0.12, attack: 0.9, decay: 0.15, type: 'bandpass' });
      tone(c, N(-24), t, { type: 'sawtooth', peak: 0.04, attack: 0.9, decay: 0.1, to: N(-12) });
      const hit = t + 0.95;
      tone(c, 62, hit, { peak: 0.5, decay: 1.4, to: 32 });
      burst(c, hit, { freq: 120, q: 0.6, peak: 0.25, decay: 0.5, type: 'lowpass' });
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(500, hit);
      lp.frequency.exponentialRampToValueAtTime(5000, hit + 1.2);
      lp.connect(master);
      [0, 4, 7, 12, 16].forEach((s) => {
        tone(c, N(-5 + s), hit, { type: 'sawtooth', peak: 0.035, attack: 0.08, decay: 2.4, detune: -7, dest: lp });
        tone(c, N(-5 + s), hit, { type: 'sawtooth', peak: 0.035, attack: 0.08, decay: 2.4, detune: 7, dest: lp });
      });
      [19, 23, 26, 31].forEach((s, i) => bell(c, N(s), hit + 0.12 + i * 0.11, 0.06, 1.6));
      break;
    }
  }
}
