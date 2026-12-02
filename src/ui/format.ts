export function fmtKg(n: number | null | undefined, digits = 1): string {
  if (n == null || !Number.isFinite(n)) return '–';
  return n.toLocaleString('de-DE', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

export function fmtInt(n: number): string {
  return Math.round(n).toLocaleString('de-DE');
}

export function fmtPct(p: number): string {
  const v = p * 100;
  if (v >= 99.5) return '> 99';
  if (v < 1) return '< 1';
  return Math.round(v).toString();
}

export function parseNum(s: string): number | null {
  const t = s.replace(',', '.').trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export function roundTo(n: number, step: number): number {
  return Math.round(n / step) * step;
}

export function todayStr(d = new Date()): string {
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
}

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export function fmtDate(t: number, withWeekday = true): string {
  const d = new Date(t);
  const s = d.toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
  return withWeekday ? `${WD[d.getDay()]}, ${s}` : s;
}

export function fmtDateLong(t: number): string {
  return new Date(t).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export function fmtTime(t: number): string {
  return new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
}

export function fmtClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return `${h ? h + ':' : ''}${mm}:${String(sec).padStart(2, '0')}`;
}

export function fmtDuration(ms: number): string {
  const min = Math.round(ms / 60000);
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${min % 60} min`;
}

export function monthLabel(t: number): string {
  return new Date(t).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
}
