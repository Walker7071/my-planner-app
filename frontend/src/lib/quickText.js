import { addDays, daysBetween, toDay, today as currentDay, weekStart, weekdayOf } from './dates.js';
import { CATEGORIES, REPEATS } from './catalog.js';
import { num } from './format.js';
import { spell } from './schedule.js';

const HOUR = 60;
const pad = (n) => String(n).padStart(2, '0');
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const LONG_DAY = '(monday|tuesday|wednesday|thursday|friday|saturday|sunday)';
/** Short names are words too ("sat", "sun cream"), so they count only at the end or before an hour. */
const SHORT_DAY = '(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(?=\\s*$|\\s+(?:at\\s+)?\\d|\\s+for\\s)';
const CATEGORY = { work: 'Work', university: 'University', uni: 'University', home: 'Home', other: 'Other' };
const RHYTHM = { day: 'DAILY', week: 'WEEKLY', month: 'MONTHLY', daily: 'DAILY', weekly: 'WEEKLY', monthly: 'MONTHLY' };

const word = (pattern) => new RegExp(`(?<![\\w#])${pattern}(?![\\w])`, 'i');
const hourOf = (h, m = 0) => (h >= 0 && h < 24 && m >= 0 && m < 60 ? h * HOUR + m : null);
const clockHour = (h, half) => (half ? (Number(h) % 12) + (half.toLowerCase() === 'pm' ? 12 : 0) : Number(h));

/** A date that exists, as a day; without a year the next one to come. */
function dateOf(d, m, year, today) {
  const at = (y) => {
    const date = new Date(y, m - 1, d, 12);
    return date.getMonth() === m - 1 && date.getDate() === d ? toDay(date) : null;
  };
  if (year) return at(year < 100 ? 2000 + year : year);
  const thisYear = Number(today.slice(0, 4));
  const day = at(thisYear);
  return day && day >= today ? day : at(thisYear + 1);
}

/** The next such weekday after today; with "next" the one in the week after this. */
function weekdayAfter(name, today, next) {
  const wanted = DAYS.indexOf(name.slice(0, 3).toLowerCase()) + 1;
  if (next) return addDays(weekStart(today), 6 + wanted);
  return addDays(today, (wanted - weekdayOf(today) + 6) % 7 + 1);
}

/**
 * Reads a line such as "Buy groceries tomorrow 17:00 for 45 min #home !". Returns what is left as the title and what was
 * understood: { title, date, time, durationMin, repeat, category, priority }, each null when it was not there; `dayGiven` tells
 * a day that was typed from one that only follows from the hour. Midnight cannot be meant, because it stands for "no particular
 * hour". `minute` is the present minute of the day.
 */
export function readLine(text, today = currentDay(), minute = 0) {
  let rest = ` ${text} `;
  const found = { date: null, time: null, durationMin: null, repeat: null, category: null, priority: null };
  // Takes the first match out of the text, unless `read` finds that it makes no sense.
  const take = (pattern, read) => {
    const match = pattern.exec(rest);
    if (!match || read(...match.slice(1)) === false) return;
    rest = `${rest.slice(0, match.index)} ${rest.slice(match.index + match[0].length)}`;
  };
  const set = (key, value) => { if (value === null || value === undefined || found[key] !== null) return false; found[key] = value; return true; };

  take(/(?<=\s)#(work|university|uni|home|other)(?=\s)/i, (c) => set('category', CATEGORY[c.toLowerCase()]));
  take(/(?<=\s)!+(?=\s)/, () => set('priority', 'HIGH'));

  // From and to, then a single hour.
  take(word('(?:at |from )?(\\d{1,2}):(\\d\\d)\\s*(?:-|–|to)\\s*(\\d{1,2}):(\\d\\d)'), (h1, m1, h2, m2) => {
    const [from, to] = [hourOf(Number(h1), Number(m1)), hourOf(Number(h2), Number(m2))];
    if (!from || to === null || to <= from) return false;
    found.durationMin = to - from;
    return set('time', from);
  });
  take(word('(?:at )?(\\d{1,2}):(\\d\\d)\\s*(am|pm)?'), (h, m, half) => set('time', hourOf(clockHour(h, half), Number(m)) || null));
  take(word('(?:at )?(\\d{1,2})\\s*(am|pm)'), (h, half) => (Number(h) > 12 ? false : set('time', hourOf(clockHour(h, half)) || null)));
  take(word('at (\\d{1,2})(?:\\.(\\d\\d))?(?!\\s*(?:%|kg|km))'), (h, m) => set('time', hourOf(Number(h), Number(m ?? 0)) || null));

  take(word('for (\\d{1,2})\\s*h(?:ours?)?\\s*(\\d{1,2})\\s*(?:min(?:utes?)?|m)?'), (h, m) => set('durationMin', Number(h) * HOUR + Number(m)));
  take(word('for (\\d+(?:[.,]\\d+)?|an?)\\s*(h|hours?|min|mins|minutes?|m)'), (n, unit) => {
    const minutes = Math.round((/^a/i.test(n) ? 1 : num(n)) * (/^h/i.test(unit) ? HOUR : 1));
    return minutes > 0 && minutes < 24 * HOUR ? set('durationMin', minutes) : false;
  });

  take(word(`every ${LONG_DAY}`), (name) => { found.repeat = 'WEEKLY'; return set('date', weekdayOf(today) === DAYS.indexOf(name.slice(0, 3).toLowerCase()) + 1 ? today : weekdayAfter(name, today)); });
  take(word('every (day|week|month)'), (unit) => set('repeat', RHYTHM[unit.toLowerCase()]));

  take(word('(?:on )?(\\d{4})-(\\d\\d)-(\\d\\d)'), (y, m, d) => set('date', dateOf(Number(d), Number(m), Number(y), today)));
  take(word(`(?:on )?(\\d{1,2})(?:st|nd|rd|th)? (?:of )?${MONTH}(?: (\\d{4}))?`), (d, m, y) => set('date', dateOf(Number(d), MONTHS.indexOf(m.slice(0, 3).toLowerCase()) + 1, Number(y), today)));
  take(word(`(?:on )?${MONTH} (\\d{1,2})(?:st|nd|rd|th)?(?:,? (\\d{4}))?`), (m, d, y) => set('date', dateOf(Number(d), MONTHS.indexOf(m.slice(0, 3).toLowerCase()) + 1, Number(y), today)));
  take(word('(?:on )?(\\d{1,2})[./](\\d\\d)(?:[./](\\d{4}|\\d\\d))?(?!\\s*(?:kg|km|%))'), (d, m, y) => set('date', dateOf(Number(d), Number(m), Number(y), today)));
  take(word('(?:on )?(today|tonight|tomorrow|tmrw?)'), (when) => {
    const name = when.toLowerCase();
    if (name === 'tonight' && found.time === null) found.time = 20 * HOUR;
    return set('date', name.startsWith('tod') || name === 'tonight' ? today : addDays(today, 1));
  });
  take(word('in (\\d{1,3}|an?) (days?|weeks?)'), (n, unit) => set('date', addDays(today, (/^a/i.test(n) ? 1 : Number(n)) * (/^w/i.test(unit) ? 7 : 1))));
  take(word(`(?:on |this |(next ))?${LONG_DAY}`), (next, name) => set('date', weekdayAfter(name, today, next)));
  take(word(`(?:on |this |(next ))?${SHORT_DAY}`), (next, name) => set('date', weekdayAfter(name, today, next)));
  // "Weekly review" is a name, "review weekly" a rhythm.
  take(/(?<=\S\s+)(daily|weekly|monthly)\s*$/i, (r) => set('repeat', RHYTHM[r.toLowerCase()]));

  const dayGiven = found.date !== null;
  // An hour alone means the next time the clock shows it; what repeats has to start some day.
  if (found.time !== null && !found.date) found.date = found.time > minute ? today : addDays(today, 1);
  if (found.repeat && !found.date) found.date = today;
  const title = rest.replace(/\s+/g, ' ').trim().replace(/(?:\s+(?:on|at|by|from))+$/i, '').replace(/^[\s,;:–-]+|[\s,;:–-]+$/g, '');
  return { ...found, dayGiven, title, time: found.time === null ? null : `${pad(Math.floor(found.time / HOUR))}:${pad(found.time % HOUR)}`, understood: Object.values(found).some((v) => v !== null) };
}

/** What the line can become, the likeliest first: { kind: 'weight', weight, date } | 'exam' | 'test' | 'task' | 'day'. */
export function readCommand(text, today = currentDay(), minute = 0) {
  const [, kg] = /^\s*(?:weight\s+)?(\d{2,3}(?:[.,]\d{1,2})?)\s*kg\s*$/i.exec(text) ?? /^\s*weight\s+(\d{2,3}(?:[.,]\d{1,2})?)\s*$/i.exec(text) ?? [];
  if (kg && num(kg) >= 20 && num(kg) <= 400) return [{ kind: 'weight', weight: num(kg), date: today }];
  const line = readLine(text, today, minute);
  if (!line.title) return line.date && !line.repeat ? [{ kind: 'day', date: line.date }] : [];
  const [, type, topic] = /^(exam|test)[\s:]+(\S.*)$/i.exec(line.title) ?? [];
  const task = { kind: 'task', ...line };
  if (!type || !line.date) return [task];
  const exam = { ...line, kind: 'exam', examKind: type.toUpperCase(), title: topic };
  return type.toLowerCase() === 'exam' ? [exam, task] : [task, exam]; // "Test the API tomorrow" is a task
}

/** What was understood, in words: ["Tomorrow", "17:00", "45 min", "Every week", "Home", "Important"]. */
export const describe = (line, today = currentDay()) => [
  line.date && sayDay(line.date, today),
  line.time,
  line.durationMin && spell(line.durationMin),
  line.repeat && REPEATS.find((r) => r.id === line.repeat).label,
  line.category && CATEGORIES.find((c) => c.id === line.category).label,
  line.priority === 'HIGH' && 'Important',
].filter(Boolean);

/** A new task out of a line; without a day of its own it lies on `day`. */
export const taskFrom = (line, day) => ({
  title: line.title, status: 'TODO', category: line.category ?? 'Other', priority: line.priority ?? 'MEDIUM', repeat: line.repeat ?? 'NONE', durationMin: line.durationMin,
  dueDate: `${line.date ?? day}T${line.time ?? '00:00'}:00`,
});

/** "Tomorrow", "Friday" within a week, otherwise "Sat 9 Jan". */
export function sayDay(day, today = currentDay()) {
  const away = daysBetween(today, day);
  if (away === 0) return 'Today';
  if (away === 1) return 'Tomorrow';
  const date = new Date(`${day}T12:00:00`);
  if (away > 1 && away < 7) return date.toLocaleDateString('en-GB', { weekday: 'long' });
  return date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', ...(day.slice(0, 4) !== today.slice(0, 4) && away > 300 && { year: 'numeric' }) });
}
