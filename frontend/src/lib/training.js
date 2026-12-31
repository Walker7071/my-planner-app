import { addDays, today as currentDay, weekDays } from './dates.js';
import { volume } from './fitness.js';
import { clock, fmt } from './format.js';

export const DAY_PARTS = [{ id: 'MORNING', label: 'Morning', hour: '08:00' }, { id: 'AFTERNOON', label: 'Afternoon', hour: '14:00' }, { id: 'EVENING', label: 'Evening', hour: '18:00' }];
const partOf = (session) => DAY_PARTS.find((p) => p.id === session.part);

/** "18:30", "Morning" or nothing. */
export const whenOf = (session) => session.startsAt?.slice(0, 5) ?? partOf(session)?.label ?? '';

/** The plan a gym session follows: the one with the same name. */
export const planOf = (session, plans) => (session.type === 'STRENGTH' ? plans.find((p) => p.name === session.title) : undefined);

const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
/** "8 exercises, 20 sets" */
export const planSize = (plan) => `${count(plan.items.length, 'exercise')}, ${count(plan.items.reduce((total, i) => total + i.sets, 0), 'set')}`;
/** "3 × 6-8" */
export const setsOf = (item) => `${item.sets} × ${item.reps}`;
/** What to aim for in every set: "tempo 2010, RIR 1, rest 3 min" */
export const targetOf = (item) => [
  item.tempo && `tempo ${item.tempo}`,
  item.rir && `RIR ${item.rir}`,
  item.restMin && `rest ${fmt(item.restMin, 1)} min`,
].filter(Boolean).join(', ');

/** Opens the workout laid out for that day. */
/** The page of one activity; only Strava knows more about it than the list. */
export const runLink = (activity) => `/running?run=${activity.id}`;
export const startLink = ({ title, day }) => `/training?start=${encodeURIComponent(title)}&day=${day}`;

/** What was done, in short: "7.1 km, 5:32 /km" or "20 sets, 5,430 kg". */
export function resultOf({ workout, activity }, settings) {
  const lifted = workout && volume(workout.sets, settings);
  if (workout) return [count(workout.sets.length, 'set'), lifted > 0 && `${fmt(lifted)} kg`].filter(Boolean).join(', ');
  const km = activity.distanceM / 1000;
  if (!km) return clock(activity.durationS);
  return [`${fmt(km, 1)} km`, activity.type === 'RUN' && `${clock(activity.durationS / km)} /km`].filter(Boolean).join(', ');
}

/** Everything done on the given days, oldest first. A gym session logged both here and on Strava counts once. */
function recordsOn(days, workouts, activities) {
  const gym = workouts.filter((w) => days.includes(w.date)).map((w) => ({ type: 'STRENGTH', day: w.date, title: w.name, workout: w }));
  const recorded = activities.map((a) => ({ type: a.type, day: a.startTime.slice(0, 10), title: a.name, activity: a }))
    .filter((r) => days.includes(r.day) && !(r.type === 'STRENGTH' && gym.some((g) => g.day === r.day)))
    .sort((a, b) => a.activity.startTime.localeCompare(b.activity.startTime));
  return [...gym, ...recorded];
}

const hour = (s) => s.startsAt ?? partOf(s)?.hour ?? '12:00';

/** The time off that covers a day. */
export const timeOffOn = (day, timeOff = []) => timeOff.find((o) => o.startsOn <= day && day <= o.endsOn);

/**
 * The sessions of the week around `day` where the plan or a move of this one week has them, in order. A time off skips what
 * lies in it (`off`), except for a session whose move says skipped: false, because it was brought back or put there by hand.
 */
function sessionsOf(day, sessions, timeOff) {
  const days = weekDays(day);
  return sessions
    .map((s) => {
      const date = days[s.weekday - 1];
      const move = s.moves?.find((m) => m.date === date);
      const usual = { ...s, date, day: date, key: `${s.id}-${days[0]}` };
      if (move?.skipped) return { ...usual, state: 'skipped', off: timeOffOn(date, timeOff) };
      const kept = move?.skipped === false;
      const same = kept && move.toDate === date && !move.startsAt && !move.durationMin; // brought back just as planned
      const entry = move && !same ? { ...usual, moved: true, day: move.toDate, startsAt: move.startsAt, part: null, durationMin: move.durationMin ?? s.durationMin } : usual;
      const off = kept ? undefined : timeOffOn(entry.day, timeOff);
      return off ? { ...entry, state: 'skipped', off } : entry;
    })
    .filter((e) => e.date >= e.startsOn && !(e.endsOn && e.date > e.endsOn))
    .sort((a, b) => a.day.localeCompare(b.day) || hour(a).localeCompare(hour(b)) || a.id - b.id);
}

/** What the plan has for the week around `day`, but was left out of it. */
export const skippedIn = (day, sessions, timeOff) => sessionsOf(day, sessions, timeOff).filter((e) => e.state === 'skipped');

/** A session without its move or skip on `date`, as a change to store. */
export function asPlanned({ id, date }, sessions) {
  const before = sessions.find((s) => s.id === id);
  return { list: 'training-sessions', before, after: { ...before, moves: before.moves.filter((m) => m.date !== date) } };
}

/** A skipped session put back where it was, as a change to store; it then also takes place in spite of a time off. */
export function broughtBack(entry, sessions) {
  const { list, before, after } = asPlanned(entry, sessions);
  if (!entry.off) return { list, before, after };
  const move = before.moves.find((m) => m.date === entry.date) ?? { date: entry.date, toDate: entry.date };
  return { list, before, after: { ...after, moves: [...after.moves, { ...move, skipped: false }] } };
}

/**
 * The planned training of the week around `day`, matched with what was really done. Every entry gets its `day`, a `state`
 * (done, missed, today or ahead) and the `record` that ticks it off. The record may lie on another day of the same week:
 * training with the same name counts on any day, anything else also counts for the nearest missed session before it.
 * `date` is the day the plan says; a session moved for this one week has another `day` and is marked `moved`. Skipped ones
 * are not there at all, so nothing counts or misses them.
 */
export function planWeek(day, { sessions, workouts, activities, timeOff }, today = currentDay()) {
  const days = weekDays(day);
  const entries = sessionsOf(day, sessions, timeOff).filter((e) => e.state !== 'skipped');

  let records = recordsOn(days, workouts, activities);
  const match = (find) => {
    records = records.filter((record) => {
      const entry = find(entries.filter((e) => !e.record && e.type === record.type), record);
      if (entry) entry.record = record;
      return !entry;
    });
  };
  match((open, r) => open.find((e) => e.title === r.title && e.day === r.day));
  match((open, r) => open.find((e) => e.title === r.title));
  match((open, r) => open.find((e) => e.day === r.day));
  match((open, r) => open.findLast((e) => e.day < r.day));

  return entries.map((e) => ({ ...e, state: e.record ? 'done' : e.day < today ? 'missed' : e.day === today ? 'today' : 'ahead' }));
}

/** The first planned session that is still to be done, of the given type or of any, today or within the next two months. */
export function nextSession(type, lists, today = currentDay()) {
  for (let week = 0; week <= 8; week++) {
    const next = planWeek(addDays(today, week * 7), lists, today).find((e) => (!type || e.type === type) && (e.state === 'today' || e.state === 'ahead'));
    if (next) return next;
  }
  return null;
}
