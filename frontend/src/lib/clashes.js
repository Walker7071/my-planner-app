import { addDays, daysBetween, today as currentDay, weekDays, weekStart } from './dates.js';
import { scheduleOf } from './schedule.js';
import { planWeek, timeOffOn } from './training.js';

const HOUR = 60;
const EARLIEST = 7 * HOUR;
const LATEST = 22 * HOUR;
/** Minutes to change, shower and get there. */
const WAY = 30;
const STEP = 15;

const minuteNow = () => new Date().getHours() * HOUR + new Date().getMinutes();
const fixed = (e) => ['class', 'exam', 'session'].includes(e.kind) && e.from !== null && !e.missed;

/** A function that gives the schedule of any day, worked out once. `lists` are all the lists that scheduleOf and planWeek take. */
export function dayPlanner(lists, today = currentDay()) {
  const weeks = new Map();
  const days = new Map();
  return (day) => {
    const monday = weekStart(day);
    if (!weeks.has(monday)) weeks.set(monday, planWeek(monday, lists, today));
    if (!days.has(day)) days.set(day, scheduleOf(day, { ...lists, training: weeks.get(monday) }));
    return days.get(day);
  };
}

/** The start nearest to the planned one at which a session fits between everything else on the day, or null. */
export function freeSlot(session, day, entries, after = 0) {
  const busy = entries.filter((e) => e.key !== session.key && e.from !== null && !e.done && !e.missed)
    .map((e) => (e.kind === 'task' ? [e.from, e.to] : [e.from - WAY, e.to + WAY]));
  let best = null;
  for (let from = Math.max(EARLIEST, Math.ceil(after / STEP) * STEP); from + session.length <= LATEST; from += STEP) {
    if (busy.some(([start, end]) => from < end && from + session.length > start)) continue;
    if (best === null || Math.abs(from - session.from) < Math.abs(best - session.from)) best = from;
  }
  return best;
}

/**
 * Training still ahead that meets a class, an exam or other training: [{ entry, other, to }]. A session planned only for a part
 * of the day also needs time to get there, one at a set hour clashes only when the two overlap. `to` is the nearest free
 * place, { day, from }: on the same day, or else on another day of that week without training; null when there is none.
 */
export function clashesOn(days, lists, today = currentDay(), minute = minuteNow()) {
  const planner = dayPlanner(lists, today);
  const from = (day) => (day === today ? minute + 1 : 0);
  return days.filter((d) => d >= today).flatMap((day) => {
    const entries = planner(day).filter(fixed);
    return entries.filter((e) => e.kind === 'session' && e.from >= from(day)).flatMap((entry) => {
      const way = entry.approx ? WAY : 0;
      // Of two sessions that meet, only the later one is in the way.
      const other = entries.find((e, i) => e !== entry && !(e.kind === 'session' && i > entries.indexOf(entry)) && e.from - way < entry.to && e.to + way > entry.from);
      if (!other) return [];
      const elsewhere = weekDays(day).filter((d) => d >= today && d !== day && !timeOffOn(d, lists.timeOff) && !planner(d).some((e) => e.kind === 'session' || e.finished))
        .sort((a, b) => Math.abs(daysBetween(a, day)) - Math.abs(daysBetween(b, day)));
      const to = [day, ...elsewhere].map((d) => ({ day: d, from: freeSlot(entry, d, planner(d), from(d)) })).find((p) => p.from !== null) ?? null;
      return [{ entry, other, to }];
    });
  });
}

/** The days of the next `weeks` weeks, starting today. */
export const daysAhead = (weeks, today = currentDay()) => Array.from({ length: weeks * 7 }, (_, i) => addDays(today, i));
