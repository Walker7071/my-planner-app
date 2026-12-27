import { addDays, daysBetween, today as currentDay, weekDays, weekStart } from './dates.js';
import { dayPlanner, freeSlot } from './clashes.js';
import { rescheduled } from './schedule.js';

const within = (off, day) => off.startsOn <= day && day <= off.endsOn;

/**
 * What a time off does to the training planned for it. With `move`, a session finds the nearest day of the same week that has
 * no other training and room for it; whatever finds none, and everything without `move`, is skipped. `changes` are the sessions
 * to store: [{ entry, day, from }] says what goes where. `lists` is what dayPlanner needs.
 */
export function aroundTimeOff(off, lists, move, today = currentDay()) {
  const others = lists.timeOff.filter((o) => o.id !== off.id);
  const before = dayPlanner({ ...lists, timeOff: others }, today);
  const skipped = [];
  const moved = [];
  const changed = new Map();
  const isOff = (day) => [...others, off].some((o) => within(o, day));

  for (let monday = weekStart(off.startsOn); monday <= off.endsOn; monday = addDays(monday, 7)) {
    const days = weekDays(monday);
    const taken = new Set(days.filter((d) => before(d).some((e) => e.kind === 'session' || e.finished)));
    for (const entry of days.filter((d) => within(off, d)).flatMap(before).filter((e) => e.kind === 'session')) {
      const free = !move || entry.missed ? [] : days.filter((d) => d >= today && !isOff(d) && !taken.has(d))
        .sort((a, b) => Math.abs(daysBetween(a, entry.day)) - Math.abs(daysBetween(b, entry.day)) || a.localeCompare(b));
      const place = free.map((day) => ({ day, from: entry.from === null ? null : freeSlot(entry, day, before(day)) })).find((p) => entry.from === null || p.from !== null);
      if (!place) {
        skipped.push(entry);
        continue;
      }
      taken.add(place.day);
      moved.push({ entry, ...place });
      const sessions = lists.sessions.map((s) => changed.get(s.id) ?? s);
      changed.set(entry.item.id, rescheduled(entry, place, sessions).after);
    }
  }
  return { skipped, moved, changes: [...changed.values()] };
}
