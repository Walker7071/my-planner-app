import { TIME_OFF } from './catalog.js';
import { clock, fmt } from './format.js';
import { CLASS_KINDS, EXAM_KINDS, classesOn, minutesOf } from './study.js';
import { repeats } from './repeat.js';
import { asPlanned, timeOffOn, whenOf } from './training.js';

const HOUR = 60;
export const DAY = 24 * HOUR;
const EXAM_LENGTH = 90;
/** How long a thing takes when nobody said how long, in minutes. */
export const usualLength = (kind, type) => (kind === 'session' && type === 'STRENGTH' ? 75 : HOUR);

const label = (list, id) => list.find((x) => x.id === id)?.label;
const pad = (n) => String(n).padStart(2, '0');
/** 885 -> "14:45" */
export const hourOf = (minutes) => `${pad(Math.floor(minutes / HOUR))}:${pad(Math.floor(minutes % HOUR))}`;
/** The present minute of the day. */
export const minuteNow = () => new Date().getHours() * HOUR + new Date().getMinutes();
const at = (dateTime) => minutesOf(dateTime.slice(11, 16)) || null; // midnight means "no particular hour"
const PART_START = { MORNING: 8 * HOUR, AFTERNOON: 14 * HOUR, EVENING: 18 * HOUR };

/**
 * Everything on a day, by start: `from` and `to` are minutes after midnight, or null for a thing without an hour.
 * `approx` marks a session planned only for a part of the day. Movable entries can be dragged, sizable ones also stretched.
 * `training` is the planned week, matched with what was done, as planWeek returns it.
 */
export function scheduleOf(day, { courses = [], exams = [], tasks = [], activities = [], workouts = [], training = [], timeOff = [], settings } = {}) {
  const entries = [];
  const add = (kind, item, { key, from, length, ...rest }) => entries.push({
    key, kind, item, day, length, from, to: from === null ? null : Math.min(DAY, from + length), ...rest,
  });
  const off = timeOffOn(day, timeOff);
  if (off) add('off', off, { key: `o${off.id}`, module: 'off', title: label(TIME_OFF, off.kind), detail: '', from: null, length: HOUR });
  classesOn(day, courses, settings).forEach((c) => {
    const from = minutesOf(c.startsAt);
    add('class', c, { key: `c${c.key}`, module: 'study', title: c.course.name, detail: [label(CLASS_KINDS, c.kind), c.room].filter(Boolean).join(', '), from, length: minutesOf(c.endsAt) - from });
  });
  exams.filter((e) => e.startsAt.startsWith(day)).forEach((e) =>
    add('exam', e, { key: `e${e.id}`, module: 'study', title: e.title, detail: [label(EXAM_KINDS, e.kind), e.room].filter(Boolean).join(', '), from: at(e.startsAt), length: EXAM_LENGTH, movable: true }));
  tasks.filter((t) => t.dueDate?.startsWith(day)).forEach((t) => {
    const done = t.status === 'DONE';
    add('task', t, { key: `t${t.id}`, module: 'plan', title: t.title, detail: 'Task', from: at(t.dueDate), length: t.durationMin ?? usualLength('task'), done, movable: !done, sizable: !done });
  });
  training.filter((s) => s.day === day && s.state !== 'done').forEach((s) => {
    const approx = !s.startsAt && Boolean(s.part);
    add('session', s, {
      key: `s${s.key}`, module: s.type === 'STRENGTH' ? 'gym' : 'run', type: s.type, title: s.title, detail: s.distanceKm ? `${fmt(s.distanceKm, 1)} km` : '',
      from: s.startsAt ? minutesOf(s.startsAt) : PART_START[s.part] ?? null, length: s.durationMin ?? usualLength('session', s.type),
      approx, when: approx ? whenOf(s) : undefined, missed: s.state === 'missed', planned: true, movable: true, sizable: true,
    });
  });
  // Training that was done keeps the name it has in the plan.
  const planned = new Map(training.filter((s) => s.record).map((s) => [s.record.activity ?? s.record.workout, s.title]));
  activities.filter((a) => a.startTime.startsWith(day)).forEach((a) =>
    add('activity', a, {
      key: `a${a.id}`, module: a.type === 'STRENGTH' ? 'gym' : 'run', type: a.type, title: planned.get(a) ?? (a.name || 'Activity'), detail: a.distanceM ? `${fmt(a.distanceM / 1000, 1)} km` : clock(a.durationS),
      from: minutesOf(a.startTime.slice(11, 16)), length: Math.max(10, Math.round(a.durationS / 60)), finished: true,
    }));
  workouts.filter((w) => w.date === day).forEach((w) =>
    add('workout', w, { key: `w${w.id}`, module: 'gym', type: 'STRENGTH', title: w.name, detail: '', from: null, length: w.durationMin ?? HOUR, finished: true }));
  return entries.sort((a, b) => (a.from ?? -1) - (b.from ?? -1) || a.to - b.to);
}

/** Things that begin closer together than this share the width; a later one lies over the earlier, whose name stays in sight above it. */
const CLOSE = 30;
const INDENT = 0.14;

/**
 * Where to draw the timed things of a day, given in order of `from`: `left` and `width` as shares of the column, `level` for what
 * lies over what, and `clear`, the minutes before something else covers it.
 */
export function layered(slots) {
  const groups = [];
  for (const slot of slots) {
    const meets = (other) => other.to > slot.from;
    let group = groups.findLast((g) => g.slots.some((s) => meets(s) && slot.from - s.from < CLOSE));
    if (!group) {
      group = { slots: [], level: Math.max(-1, ...groups.filter((g) => g.slots.some(meets)).map((g) => g.level)) + 1 };
      groups.push(group);
    }
    const taken = new Set(group.slots.filter(meets).map((s) => s.column));
    let column = 0;
    while (taken.has(column)) column++;
    group.slots.push({ ...slot, column });
  }
  const placed = groups.flatMap(({ slots: mine, level }) => {
    const start = Math.min(0.5, level * INDENT);
    const width = (1 - start) / Math.max(...mine.map((s) => s.column + 1));
    return mine.map((s) => ({ ...s, level, left: start + s.column * width, width }));
  });
  return placed.map((s) => {
    const over = placed.filter((o) => o.level > s.level && o.from < s.to && o.to > s.from && o.left < s.left + s.width);
    return { ...s, clear: Math.min(s.to, ...over.map((o) => o.from)) - s.from };
  });
}

/** What has a set hour and may still matter: for the clock on Today. */
export const agenda = (day, lists) => scheduleOf(day, lists).filter((e) => e.from !== null && !e.approx && !e.done);

/**
 * An entry put on another day, at another hour (`from`, null for none) or made longer. Returns the changed item and the
 * list it belongs to, or null when nothing changes. A session changes in this one week only; put back where the plan has
 * it, it follows the plan again; put into a time off, it takes place all the same. A repeating task remembers its date, so that the
 * next one comes as usual.
 */
export function rescheduled(entry, { day, from, length = entry.length }, sessions = [], timeOff = []) {
  if (day === entry.day && from === entry.from && length === entry.length) return null;
  const time = from === null ? '00:00' : hourOf(from);
  if (entry.kind === 'exam') return { list: 'exams', before: entry.item, after: { ...entry.item, startsAt: `${day}T${time}:00` } };
  if (entry.kind === 'task') {
    const { item } = entry;
    return { list: 'tasks', before: item, after: {
      ...item, dueDate: `${day}T${time}:00`, durationMin: length === entry.length ? item.durationMin : length, repeatFrom: repeats(item) ? item.repeatFrom ?? item.dueDate : null,
    } };
  }
  const before = sessions.find((s) => s.id === entry.item.id);
  const usual = before.durationMin ?? usualLength('session', before.type);
  const sameHour = before.startsAt ? from === minutesOf(before.startsAt) : from === null && !before.part;
  const asPlanned = day === entry.item.date && sameHour && length === usual;
  const moves = before.moves.filter((m) => m.date !== entry.item.date);
  const inTimeOff = Boolean(timeOffOn(day, timeOff));
  if (!asPlanned || inTimeOff) {
    moves.push({ date: entry.item.date, toDate: day, startsAt: from === null ? null : `${time}:00`, durationMin: length === usual ? null : length, ...(inTimeOff && { skipped: false }) });
  }
  return { list: 'training-sessions', before, after: { ...before, moves } };
}

/**
 * A session or a class left out on this one day, as a change to store. Null for everything else: that is simply deleted.
 */
export function discarded({ kind, item, day }, { sessions, courses }) {
  if (kind === 'session') {
    const { before, after } = asPlanned(item, sessions);
    return { list: 'training-sessions', before, after: { ...after, moves: [...after.moves, { date: item.date, toDate: item.date, skipped: true }] } };
  }
  if (kind === 'class') {
    const before = courses.find((c) => c.id === item.course.id);
    return { list: 'courses', before, after: { ...before, cancelled: [...before.cancelled, { date: day, startsAt: item.startsAt }] } };
  }
  return null;
}

/** What deleting an entry from its day means, in words for a button. */
export function discardLabel({ kind, item }) {
  if (kind === 'session') return 'Skip this week';
  if (kind === 'class') return 'Cancel this class';
  if (kind === 'off') return 'Delete the time off';
  return kind === 'task' && repeats(item) ? 'Skip this one' : 'Delete';
}

/** 95 -> "1 h 35 min" */
export const spell = (minutes) => {
  const h = Math.floor(minutes / HOUR);
  const m = Math.round(minutes % HOUR);
  return [h && `${h} h`, (m || !h) && `${m} min`].filter(Boolean).join(' ');
};
