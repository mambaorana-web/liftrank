/**
 * Rückblick-Soundtrack – eigene Komposition, live mit Web Audio erzeugt (keine Audiodateien, keine fremden Songs).
 *
 * Aufbau: Moll-Akkordfolge über 4 Takte, 96–108 BPM, alles aus Monats-Seed abgeleitet (Tonart, Tempo, Akkordfolge,
 * Melodie-Motiv, Schlagzeug-Variante) – jeder Monat klingt etwas anders, derselbe Monat immer gleich.
 * Arrangement in vier Teilen, umgeschaltet über setRecapSection():
 *   0 Intro   – Flächen-Akkorde, leise Hi-Hats
 *   1 Groove  – Kick, Snare, Hi-Hats, Bass, Motiv jeden zweiten Takt
 *   2 Höhepunkt (Rang-Aufstieg) – zusätzlich Arpeggio, offene Hi-Hats, hellere Flächen
 *   3 Outro   – Flächen, Bass lang, leiser Kick, sanftes Ausblenden
 * Wechsel greifen am nächsten Taktanfang, damit nichts holpert.
 *
 * Audio-Sitzung „ambient“ (siehe audioSession.ts): mischt sich mit laufender Musik anderer Apps und folgt dem
 * Stumm-Schalter des iPhones – der Rückblick soll niemandem die eigene Playlist abschalten.
 */
import { setAmbientAudio } from './audioSession';

type Section = 0 | 1 | 2 | 3;

interface Song {
  bpm: number;
  root: number; // MIDI-Grundton des Basses
  chords: { off: number; minor: boolean }[];
  motif: (number | null)[]; // 16 Schritte (2 Takte à 8 Achtel), Skalenstufen der Moll-Pentatonik
  kickVar: number;
}

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let bus: GainNode | null = null;
let delaySend: GainNode | null = null;
let noise: AudioBuffer | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let song: Song | null = null;
let step = 0;
let nextTime = 0;
let section: Section = 0;
let pendingSection: Section = 0;
let paused = false;
let stopping = false;

const LOOKAHEAD = 0.1;
const TICK_MS = 25;
const VOLUME = 0.62;

/** deterministischer Zufall */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PROGRESSIONS: { off: number; minor: boolean }[][] = [
  [{ off: 0, minor: true }, { off: 8, minor: false }, { off: 3, minor: false }, { off: 10, minor: false }], // i–VI–III–VII
  [{ off: 0, minor: true }, { off: 5, minor: true }, { off: 8, minor: false }, { off: 10, minor: false }], // i–iv–VI–VII
  [{ off: 0, minor: true }, { off: 10, minor: false }, { off: 8, minor: false }, { off: 7, minor: true }], // i–VII–VI–v
  [{ off: 0, minor: true }, { off: 3, minor: false }, { off: 10, minor: false }, { off: 5, minor: true }], // i–III–VII–iv
];
const ROOTS = [45, 43, 40, 38, 41, 44]; // A2, G2, E2, D2, F2, G#2
const PENTA = [0, 3, 5, 7, 10, 12, 15, 17];

export function composeSong(seed: number): Song {
  const r = mulberry32(seed);
  const bpm = 96 + Math.floor(r() * 13);
  const root = ROOTS[Math.floor(r() * ROOTS.length)];
  const chords = PROGRESSIONS[Math.floor(r() * PROGRESSIONS.length)];
  const motif: (number | null)[] = [];
  let deg = 2 + Math.floor(r() * 3);
  for (let i = 0; i < 16; i++) {
    const rest = i % 8 === 7 || r() < 0.28;
    if (rest) motif.push(null);
    else {
      deg = Math.max(0, Math.min(PENTA.length - 1, deg + (r() < 0.5 ? -1 : 1) * (r() < 0.75 ? 1 : 2)));
      motif.push(deg);
    }
  }
  return { bpm, root, chords, motif, kickVar: Math.floor(r() * 3) };
}

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

function noiseBuffer(c: AudioContext): AudioBuffer {
  if (noise && noise.sampleRate === c.sampleRate) return noise;
  const b = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const d = b.getChannelData(0);
  const rnd = mulberry32(7);
  for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1;
  noise = b;
  return b;
}

function env(g: GainNode, t: number, peak: number, attack: number, decay: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function kick(c: AudioContext, t: number, peak = 0.9) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(44, t + 0.13);
  env(g, t, peak, 0.004, 0.34);
  o.connect(g).connect(bus!);
  o.start(t);
  o.stop(t + 0.42);
}

function snare(c: AudioContext, t: number) {
  const n = c.createBufferSource();
  n.buffer = noiseBuffer(c);
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 1900;
  f.Q.value = 0.8;
  const g = c.createGain();
  env(g, t, 0.32, 0.002, 0.17);
  n.connect(f).connect(g).connect(bus!);
  n.start(t);
  n.stop(t + 0.22);
  const o = c.createOscillator();
  const og = c.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(205, t);
  o.frequency.exponentialRampToValueAtTime(150, t + 0.08);
  env(og, t, 0.18, 0.002, 0.09);
  o.connect(og).connect(bus!);
  o.start(t);
  o.stop(t + 0.12);
}

function hat(c: AudioContext, t: number, open = false, peak = 0.09) {
  const n = c.createBufferSource();
  n.buffer = noiseBuffer(c);
  const f = c.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = 7600;
  const g = c.createGain();
  env(g, t, open ? peak * 1.4 : peak, 0.001, open ? 0.22 : 0.035);
  n.connect(f).connect(g).connect(bus!);
  n.start(t, Math.random() * 0.5);
  n.stop(t + (open ? 0.3 : 0.06));
}

function bass(c: AudioContext, t: number, midi: number, dur: number) {
  const o = c.createOscillator();
  const f = c.createBiquadFilter();
  const g = c.createGain();
  o.type = 'sawtooth';
  o.frequency.value = hz(midi);
  f.type = 'lowpass';
  f.frequency.setValueAtTime(620, t);
  f.frequency.exponentialRampToValueAtTime(220, t + dur);
  env(g, t, 0.26, 0.008, dur);
  o.connect(f).connect(g).connect(bus!);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function pad(c: AudioContext, t: number, notes: number[], dur: number, bright: number) {
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = bright;
  f.Q.value = 0.6;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.07, t + Math.min(0.6, dur * 0.3));
  g.gain.setValueAtTime(0.07, t + dur * 0.75);
  g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.25);
  f.connect(g).connect(bus!);
  for (const m of notes)
    for (const det of [-7, 7]) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = hz(m);
      o.detune.value = det;
      o.connect(f);
      o.start(t);
      o.stop(t + dur + 0.3);
    }
}

function lead(c: AudioContext, t: number, midi: number, peak = 0.11, decay = 0.28) {
  const o = c.createOscillator();
  const o2 = c.createOscillator();
  const g = c.createGain();
  o.type = 'triangle';
  o2.type = 'sine';
  o.frequency.value = hz(midi);
  o2.frequency.value = hz(midi + 12);
  const g2 = c.createGain();
  g2.gain.value = 0.25;
  env(g, t, peak, 0.006, decay);
  o.connect(g);
  o2.connect(g2).connect(g);
  g.connect(bus!);
  g.connect(delaySend!);
  o.start(t);
  o2.start(t);
  o.stop(t + decay + 0.05);
  o2.stop(t + decay + 0.05);
}

function chordNotes(s: Song, bar: number): number[] {
  const ch = s.chords[bar % 4];
  const base = s.root + 12 + ch.off;
  return [base, base + (ch.minor ? 3 : 4), base + 7, base + 12];
}

function scheduleStep(c: AudioContext, s: Song, i: number, t: number) {
  const sixteenth = 60 / s.bpm / 4;
  const pos = i % 16;
  const bar = Math.floor(i / 16);
  if (pos === 0) section = pendingSection;
  const ch = s.chords[bar % 4];
  const bassRoot = s.root + ch.off;
  const sec = section;
  // Flächen pro Takt
  if (pos === 0) pad(c, t, chordNotes(s, bar), sixteenth * 16, sec === 2 ? 2400 : sec === 0 ? 900 : 1500);
  // Schlagzeug
  if (sec === 1 || sec === 2) {
    const kicks = s.kickVar === 0 ? [0, 8, 10] : s.kickVar === 1 ? [0, 6, 8] : [0, 7, 8, 14];
    if (kicks.includes(pos)) kick(c, t);
    if (sec === 2 && pos === 15 && bar % 2 === 1) kick(c, t, 0.6);
    if (pos === 4 || pos === 12) snare(c, t);
    if (pos % 2 === 0) hat(c, t, false, pos % 4 === 2 ? 0.1 : 0.06);
    if (sec === 2 && pos % 4 === 2) hat(c, t, true);
  } else if (sec === 0) {
    if (pos % 4 === 2) hat(c, t, false, 0.045);
  } else if (sec === 3) {
    if (pos === 0) kick(c, t, 0.5);
    if (pos % 4 === 2) hat(c, t, false, 0.04);
  }
  // Bass
  if (sec === 1 || sec === 2) {
    if (pos === 0 || pos === 8) bass(c, t, bassRoot, sixteenth * 2.6);
    if (pos === 3 || pos === 11) bass(c, t, bassRoot, sixteenth * 1.2);
    if (pos === 14) bass(c, t, bassRoot + 7, sixteenth * 1.4);
  } else if (sec === 3 && pos === 0) bass(c, t, bassRoot, sixteenth * 14);
  // Motiv / Arpeggio
  const melRoot = s.root + 24;
  if ((sec === 1 && bar % 2 === 1) || sec === 2) {
    if (pos % 2 === 0) {
      const deg = s.motif[(pos / 2 + (bar % 2) * 8) % 16];
      if (deg != null) lead(c, t, melRoot + PENTA[deg]);
    }
  }
  if (sec === 2 && pos % 2 === 1) {
    const notes = chordNotes(s, bar);
    lead(c, t, notes[(pos >> 1) % notes.length] + 12, 0.045, 0.12);
  }
}

function tick() {
  const c = ctx;
  const s = song;
  if (!c || !s || paused || c.state !== 'running') return;
  const sixteenth = 60 / s.bpm / 4;
  while (nextTime < c.currentTime + LOOKAHEAD) {
    scheduleStep(c, s, step, nextTime);
    nextTime += sixteenth;
    step++;
  }
}

/** Startet den Soundtrack (vorherigen sauber beenden). Muss in einer Nutzer-Geste aufgerufen werden (iOS). */
export function startRecapMusic(seed: number): void {
  if (typeof window === 'undefined') return;
  stopNow();
  try {
    setAmbientAudio();
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const c = new AC();
    ctx = c;
    master = c.createGain();
    master.gain.setValueAtTime(0.0001, c.currentTime);
    master.gain.linearRampToValueAtTime(VOLUME, c.currentTime + 1.6);
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 3.5;
    master.connect(comp).connect(c.destination);
    bus = c.createGain();
    bus.gain.value = 1;
    bus.connect(master);
    // kleines Echo für die Melodie
    const delay = c.createDelay(1);
    const fb = c.createGain();
    delaySend = c.createGain();
    delaySend.gain.value = 0.28;
    fb.gain.value = 0.32;
    song = composeSong(seed);
    delay.delayTime.value = (60 / song.bpm) * 0.75;
    delaySend.connect(delay).connect(fb).connect(delay);
    delay.connect(master);
    step = 0;
    section = pendingSection;
    nextTime = c.currentTime + 0.08;
    paused = false;
    stopping = false;
    if (c.state === 'suspended') void c.resume();
    timer = setInterval(tick, TICK_MS);
    tick();
  } catch {
    stopNow();
  }
}

/** Arrangement wählen (greift am nächsten Taktanfang). */
export function setRecapSection(i: number): void {
  pendingSection = Math.max(0, Math.min(3, Math.round(i))) as Section;
}

export function pauseRecapMusic(): void {
  if (!ctx || paused) return;
  paused = true;
  void ctx.suspend().catch(() => undefined);
}

export function resumeRecapMusic(): void {
  if (!ctx || stopping) return;
  paused = false;
  const c = ctx;
  void c.resume().then(() => {
    // Nach einer Pause nicht alle verpassten Schläge auf einmal nachholen
    if (nextTime < c.currentTime) nextTime = c.currentTime + 0.05;
  }).catch(() => undefined);
}

function stopNow() {
  if (timer) clearInterval(timer);
  timer = null;
  const c = ctx;
  ctx = null;
  master = bus = delaySend = null;
  song = null;
  paused = false;
  stopping = false;
  if (c) void c.close().catch(() => undefined);
}

/** Ausblenden und Audio freigeben. */
export function stopRecapMusic(fadeMs = 600): void {
  const c = ctx;
  if (!c || !master) return stopNow();
  if (fadeMs <= 0 || c.state !== 'running') return stopNow();
  stopping = true;
  const g = master.gain;
  g.cancelScheduledValues(c.currentTime);
  g.setValueAtTime(g.value, c.currentTime);
  g.linearRampToValueAtTime(0.0001, c.currentTime + fadeMs / 1000);
  setTimeout(() => {
    if (ctx === c) stopNow();
  }, fadeMs + 50);
}

export function isMusicPlaying(): boolean {
  return !!ctx && !paused && !stopping && ctx.state === 'running';
}

/** Für Tests/E2E: Zustand des Audio-Kontexts */
export function musicContextState(): AudioContextState | 'none' {
  return ctx ? ctx.state : 'none';
}
