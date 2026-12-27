import { fmt } from './format.js';
import { groupSets } from './fitness.js';

/** The sets of every exercise from the last workout that had it, up to `day`; `except` is the id of the workout being edited. */
export function lastSets(workouts, day, except) {
  const last = new Map();
  for (const w of [...workouts].filter((x) => x.id !== except && x.date <= day).sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)) {
    for (const g of groupSets(w.sets)) last.set(g.exercise, g.sets);
  }
  return last;
}

/** "6-8" -> [6, 8], "8" -> [8, 8]; null for "max" and for anything that is not counted in reps, such as "20-30 s". */
export function repRange(reps) {
  const [, low, high] = /^\s*(\d+)\s*(?:[-–]\s*(\d+)\s*)?$/.exec(reps ?? '') ?? [];
  return low ? [Number(low), Number(high ?? low)] : null;
}

/** The smallest useful change of a weight, in kg: light dumbbells go up in smaller steps than a barbell. */
const stepOf = (weight) => (weight < 20 ? 1 : 2.5);

/**
 * What to lift now, from the sets of the last time and the plan of the exercise (`sets`, `reps`): more once every planned set
 * reached the top of the range, less when not even the best set reached the bottom, otherwise the same with more reps.
 * Null for the first time and without a range.
 */
export function nextWeight(last, { sets, reps }) {
  const range = repRange(reps);
  const done = (last ?? []).filter((s) => s.reps > 0);
  if (!range || !done.length) return null;
  const [low, high] = range;
  const weight = Math.max(...done.map((s) => s.weight));
  const heaviest = done.filter((s) => s.weight === weight);
  const every = heaviest.length >= sets && heaviest.every((s) => s.reps >= high);
  if (!weight) return { weight, change: 0, why: every ? `Every set reached ${high} last time. Add weight or a harder variant.` : `Aim for ${high} reps in every set.` };
  const step = stepOf(weight);
  if (every) return { weight: weight + step, change: step, why: `Every set reached ${high} last time, so ${fmt(step, 1)} kg more.` };
  if (heaviest.every((s) => s.reps < low) && weight > step) return { weight: weight - step, change: -step, why: `Under ${low} reps last time, so ${fmt(step, 1)} kg less.` };
  return { weight, change: 0, why: `More weight once every set reaches ${high}.` };
}
