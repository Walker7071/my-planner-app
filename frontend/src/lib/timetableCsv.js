import { weekdayOf } from './dates.js';

/** Kinds of classes as the university names them. The order matters: "ćwiczenia laboratoryjne" is a lab. */
const KINDS = [[/laborator/, 'LAB'], [/projekt/, 'PROJECT'], [/lektorat/, 'LANGUAGE'], [/wyk[łl]ad/, 'LECTURE'], [/seminari|konwersator/, 'SEMINAR'], [/[ćc]wiczen/, 'EXERCISE']];
const REQUIRED = ['nazwa_przedmiotu', 'data', 'poczatek', 'koniec'];

/** Text of a file saved in UTF-8 or, by older Windows programs, in Windows-1250. */
export function decode(buffer) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('windows-1250').decode(buffer);
  }
}

/** Rows of cells; a quoted cell may contain the separator, line breaks and doubled quotes. */
function cells(text) {
  const separator = [';', '\t', ','].find((s) => text.split('\n', 1)[0].includes(s)) ?? ';';
  const rows = [[]];
  let cell = '';
  let quoted = false;
  const endCell = () => { rows.at(-1).push(cell.trim()); cell = ''; };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += c; i++; } else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === separator) endCell();
    else if (c === '\n') { endCell(); rows.push([]); } else cell += c;
  }
  endCell();
  return rows.filter((row) => row.some(Boolean));
}

/** "2026-10-01", or "01.10.2026" after the file went through a spreadsheet. */
function dayOf(text = '') {
  const [, y, m, d] = text.match(/^(\d{4})-(\d\d?)-(\d\d?)/) ?? [];
  const [, d2, m2, y2] = text.match(/^(\d\d?)[./-](\d\d?)[./-](\d{4})$/) ?? [];
  const day = [y ?? y2, (m ?? m2)?.padStart(2, '0'), (d ?? d2)?.padStart(2, '0')].join('-');
  const date = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day) ? day : null;
}

/** "9:45" -> "09:45" */
function hourOf(text = '') {
  const [, h, m] = text.match(/^(\d\d?):(\d\d)/) ?? [];
  return h < 24 && m < 60 ? `${h.padStart(2, '0')}:${m}` : null;
}

/**
 * Reads the timetable exported by the university: one row per class, each on its own date.
 * Returns null when it is some other file, otherwise the subjects with their classes and the number of unreadable rows.
 */
export function readTimetable(text) {
  const [head = [], ...rows] = cells(text.replace(/^\uFEFF/, ''));
  const columns = head.map((name) => name.toLowerCase());
  if (!REQUIRED.every((name) => columns.includes(name))) return null;

  const subjects = new Map();
  let skipped = 0;
  for (const row of rows) {
    const get = (name) => row[columns.indexOf(name)] ?? '';
    const [name, date, startsAt, endsAt] = [get('nazwa_przedmiotu'), dayOf(get('data')), hourOf(get('poczatek')), hourOf(get('koniec'))];
    if (!name || !date || !startsAt || !endsAt || endsAt <= startsAt) {
      skipped++;
      continue;
    }
    if (!subjects.has(name)) subjects.set(name, { name, lecturers: new Set(), classes: new Map() });
    const subject = subjects.get(name);
    if (get('prowadzacy')) subject.lecturers.add(get('prowadzacy'));
    const kind = KINDS.find(([pattern]) => pattern.test(get('rodzaj_zajec').toLowerCase()))?.[1] ?? 'OTHER';
    const room = /on-?line/i.test(get('nr_sali')) ? 'Online' : [get('budynek'), get('nr_sali')].filter(Boolean).join(' ') || null;
    // The same class listed twice counts once.
    subject.classes.set([date, startsAt, kind, room].join(), { weekday: weekdayOf(date), date, startsAt, endsAt, kind, room, weeks: 'ONCE' });
  }
  return {
    skipped,
    subjects: [...subjects.values()].map(({ name, lecturers, classes }) => ({
      name: name.slice(0, 255),
      lecturer: [...lecturers].join(', ').slice(0, 255) || null,
      classes: [...classes.values()].sort((a, b) => `${a.date}${a.startsAt}`.localeCompare(`${b.date}${b.startsAt}`)),
    })),
  };
}

const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** The subject from this semester that an imported one belongs to. */
export const matching = (subject, courses) => courses.find((c) => !c.archived && sameName(c.name, subject.name));

/** What to store for an imported subject: a new one, or the existing one with its classes replaced and the rest kept. */
export function courseFrom(subject, courses) {
  const old = matching(subject, courses);
  return old ? { ...old, lecturer: subject.lecturer ?? old.lecturer, classes: subject.classes } : { ...subject, absences: 0, archived: false, grades: [] };
}
