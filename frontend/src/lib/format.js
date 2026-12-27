/** Reads a number typed by a person: accepts a decimal comma, returns null for an empty field. */
export const num = (text) => {
  if (text === null || text === undefined || String(text).trim() === '') return null;
  const n = Number(String(text).replace(',', '.').replace(/\s/g, ''));
  return Number.isFinite(n) ? n : null;
};

export const round = (n, digits = 0) => Math.round(n * 10 ** digits) / 10 ** digits;
export const sum = (list, pick = (x) => x) => list.reduce((total, item) => total + (pick(item) ?? 0), 0);
export const average = (list) => (list.length ? sum(list) / list.length : null);

export const fmt = (n, digits = 0) =>
  n === null || n === undefined ? '–' : n.toLocaleString('en-GB', { maximumFractionDigits: digits });

/** A difference always shows its sign: +0.4, −1.2, 0. */
export const signed = (n, digits = 1) => {
  const r = round(n, digits);
  return `${r > 0 ? '+' : r < 0 ? '\u2212' : ''}${fmt(Math.abs(r), digits)}`;
};

export const waitingText = (n) => `${n} ${n === 1 ? 'change waits' : 'changes wait'}`;

/** A grade always shows one decimal place: 4.5 or 5.0. */
export const fmtGrade = (g) => g.toLocaleString('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** At most five even steps covering the range; `steps` are the allowed distances, smallest first. */
export function axisTicks(min, max, steps = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000]) {
  const count = (s) => Math.ceil(max / s) - Math.floor(min / s);
  const step = steps.find((s) => count(s) <= 5) ?? steps.at(-1);
  const first = Math.floor(min / step);
  return Array.from({ length: Math.max(1, count(step)) + 1 }, (_, i) => round((first + i) * step, 2));
}

const pad = (n) => String(n).padStart(2, '0');

/** 3725 -> "1:02:05", 305 -> "5:05" */
export const clock = (seconds) => {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
};

/** 27000 -> "7:30" (hours and minutes) */
export const hours = (seconds) => {
  const m = Math.round(seconds / 60);
  return `${Math.floor(m / 60)}:${pad(m % 60)}`;
};

/** "45:30" or "1:45:30" or "45" (minutes) -> seconds; null when it is none of these */
export const parseClock = (text) => {
  const parts = String(text ?? '').trim().split(':');
  if (parts.length > 3 || parts.some((p) => !/^\d+$/.test(p))) return null;
  const n = parts.map(Number);
  if (n.slice(1).some((p) => p > 59)) return null;
  if (n.length === 1) return n[0] * 60;
  return n.length === 2 ? n[0] * 60 + n[1] : n[0] * 3600 + n[1] * 60 + n[2];
};
