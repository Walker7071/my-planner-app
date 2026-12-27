import { addDays, today as currentDay, weekDays, weekStart } from './dates.js';
import { oneRepMax, records, volume } from './fitness.js';
import { average, sum } from './format.js';
import { classesOn, minutesOf } from './study.js';
import { planWeek, skippedIn } from './training.js';

const MOVING = ['RUN', 'BIKE', 'WALK', 'SWIM'];

/** Minutes of training per day, by kind; a gym session logged both here and on Strava counts once, as the longer of the two. */
export function trainingMinutes(workouts, activities) {
  const days = new Map();
  const at = (d) => { if (!days.has(d)) days.set(d, { run: 0, gym: 0, recordedGym: 0, other: 0 }); return days.get(d); };
  // Without a duration, a set takes about three minutes including rest.
  workouts.forEach((w) => { at(w.date).gym += w.durationMin ?? w.sets.length * 3; });
  activities.forEach((a) => {
    const key = a.type === 'RUN' ? 'run' : a.type === 'STRENGTH' ? 'recordedGym' : 'other';
    at(a.startTime.slice(0, 10))[key] += a.durationS / 60;
  });
  days.forEach((d) => { d.gym = Math.max(d.gym, d.recordedGym); d.total = d.run + d.gym + d.other; });
  return days;
}

/** The figures of one week. Null where there is nothing to count: no weighing, no habits. */
export function weekFigures(monday, lists, today = currentDay()) {
  const days = weekDays(monday);
  const has = (day) => days.includes(day?.slice(0, 10));
  const { workouts, activities, sessions, timeOff } = lists;
  const plan = planWeek(monday, lists, today);
  const minutes = trainingMinutes(workouts, activities);
  // A habit made later in the year must not count as neglected before its first day.
  const habits = lists.habits.filter((h) => h.days.some((d) => d <= days[6]));
  const target = sum(habits, (h) => h.weeklyTarget);
  return {
    plan,
    skipped: skippedIn(monday, sessions, timeOff),
    done: plan.filter((e) => e.state === 'done').length,
    minutes: days.map((d) => ({ day: d, ...minutes.get(d) })),
    trainingMin: sum(days, (d) => minutes.get(d)?.total),
    km: sum(activities.filter((a) => a.type === 'RUN' && has(a.startTime)), (a) => a.distanceM) / 1000,
    lifted: sum(workouts.filter((w) => has(w.date)), (w) => volume(w.sets)),
    weight: average(lists.body.filter((m) => m.weight && has(m.date)).map((m) => m.weight)),
    focusMin: sum(lists.focus.filter((f) => has(f.finishedAt)), (f) => f.minutes),
    tasks: lists.tasks.filter((t) => has(t.completedAt)).length,
    habits: target ? sum(habits, (h) => Math.min(h.weeklyTarget, h.days.filter(has).length)) / target : null,
    moods: days.map((d) => ({ day: d, mood: lists.days.find((l) => l.date === d)?.mood ?? null })),
  };
}

/** What was better in the week than ever before: heavier sets, and the longest activity of a kind. First times are not records. */
export function weekRecords(monday, { workouts, activities }) {
  const days = weekDays(monday);
  const before = new Map(records(workouts.filter((w) => w.date < monday)).map((r) => [r.exercise, r]));
  const lifts = records(workouts.filter((w) => days.includes(w.date)))
    .filter((r) => r.max > 0 && before.has(r.exercise) && r.max > before.get(r.exercise).max)
    .map((r) => ({ ...r, before: before.get(r.exercise) }))
    .sort((a, b) => b.max / oneRepMax(b.before.weight, b.before.reps) - a.max / oneRepMax(a.before.weight, a.before.reps));
  const far = (list) => list.reduce((best, a) => (a.distanceM > (best?.distanceM ?? 0) ? a : best), null);
  const distances = MOVING.flatMap((type) => {
    const mine = activities.filter((a) => a.type === type);
    const longest = far(mine.filter((a) => days.includes(a.startTime.slice(0, 10))));
    const old = far(mine.filter((a) => a.startTime < monday));
    return longest && old && longest.distanceM > old.distanceM ? [{ type, km: longest.distanceM / 1000, before: old.distanceM / 1000 }] : [];
  });
  return { lifts, distances };
}

/** What waits in the week after the given one: exams and tasks by date, the planned training and the hours of classes. */
export function weekAhead(monday, lists, today = currentDay()) {
  const next = addDays(weekStart(monday), 7);
  const days = weekDays(next);
  const has = (day) => days.includes(day?.slice(0, 10));
  const open = lists.tasks.filter((t) => t.status !== 'DONE' && t.dueDate);
  const plan = planWeek(next, lists, today);
  return {
    days,
    exams: lists.exams.filter((e) => has(e.startsAt)).sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
    tasks: open.filter((t) => has(t.dueDate)).sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    late: open.filter((t) => t.dueDate.slice(0, 10) < next).sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    gym: plan.filter((e) => e.type === 'STRENGTH').length,
    other: plan.filter((e) => e.type !== 'STRENGTH').length,
    km: sum(plan, (e) => e.distanceKm),
    classMin: sum(days.flatMap((d) => classesOn(d, lists.courses, lists.settings)), (c) => minutesOf(c.endsAt) - minutesOf(c.startsAt)),
  };
}
