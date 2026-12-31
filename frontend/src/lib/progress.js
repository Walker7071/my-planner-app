import { fmt } from './format.js';
import { HOLDS } from './catalog.js';
import { SHORTEST_HOLD, countOf, groupSets, holdText } from './fitness.js';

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

/** "20-30 s per side" -> [20, 30], "1 min" -> [60, 60]; null for anything that is not a time. */
export function timeRange(reps) {
  const [, low, high, unit] = /^\s*(\d+)\s*(?:[-–]\s*(\d+)\s*)?(s|secs?|seconds?|m|mins?|minutes?)(?![a-z])/i.exec(reps ?? '') ?? [];
  const times = /^m/i.test(unit) ? 60 : 1;
  return low ? [low * times, (high ?? low) * times] : null;
}

/** How long to hold an exercise; a plank "3 × 45" is in seconds too. */
const holdRange = (reps) => timeRange(reps) ?? repRange(reps);

/** Whether an exercise is held for a time instead of repeated: as its plan, its name or the last time say. */
export function isHold(exercise, reps, last = []) {
  if (timeRange(reps)) return true;
  const range = repRange(reps);
  if (range) return HOLDS.has(exercise) && range[1] >= SHORTEST_HOLD;
  return HOLDS.has(exercise) || last.some((s) => s.seconds > 0);
}

/** What stands in an empty field: the range without its unit. */
export function goalText(reps, hold) {
  const range = hold && holdRange(reps);
  return range ? [...new Set(range)].join('-') : reps;
}

/** The same as nextWeight for an exercise that is held: how long this time. */
export function nextHold(last, { sets, reps }) {
  const range = holdRange(reps);
  const done = (last ?? []).map((s) => s.seconds || s.reps).filter((s) => s > 0);
  if (!range || !done.length) return null;
  const goal = holdText(range[1]);
  const every = done.length >= sets && done.every((s) => s >= range[1]);
  return { weight: 0, change: 0, why: every ? `Every set reached ${goal} last time. Hold longer or take a harder variant.` : `Aim for ${goal} in every set.` };
}

/**
 * What a set most likely comes to, to be written down with one press: the same as the last time (`last` is that set) within the
 * planned range, and its lower end with more weight. Null when nothing is known.
 */
export function likely({ target, weight }, last, hold) {
  const range = hold ? holdRange(target) : repRange(target);
  const before = hold ? last?.seconds : last?.reps;
  if (!range) return before || null;
  if (!before || (!hold && weight > last.weight)) return range[0];
  return Math.min(range[1], Math.max(range[0], before));
}

/** By how much a weight can go up, in kg, to choose from. */
export const STEPS = [0.5, 1, 1.25, 2, 2.5, 5, 10];
/** The setting that holds the choice for an exercise. */
export const stepKey = (exercise) => `step.${exercise}`.slice(0, 200);
/** The smallest change of a weight. Unless one was chosen, light weights go up in smaller steps, and pairs of dumbbells as they stand in most gyms. */
export const stepOf = (exercise, weight, settings) => Number(settings[stepKey(exercise)]) || (weight < (countOf(exercise, settings).hands ? 10 : 20) ? 1 : 2.5);

/**
 * What to lift now, from the sets of the last time and the exercise in the plan (`sets`, `reps`): more once every planned set
 * reached the top of the range, less when not even the best set reached the bottom, otherwise the same with more reps.
 * Null for the first time and without a range.
 */
export function nextWeight(last, { exercise, sets, reps }, settings) {
  const range = repRange(reps);
  const done = (last ?? []).filter((s) => s.reps > 0);
  if (!range || !done.length) return null;
  const [low, high] = range;
  const weight = Math.max(...done.map((s) => s.weight));
  const heaviest = done.filter((s) => s.weight === weight);
  const every = heaviest.length >= sets && heaviest.every((s) => s.reps >= high);
  if (!weight) return { weight, change: 0, why: every ? `Every set reached ${high} last time. Add weight or a harder variant.` : `Aim for ${high} reps in every set.` };
  const step = stepOf(exercise, weight, settings);
  if (every) return { weight: weight + step, change: step, why: `Every set reached ${high} last time, so ${fmt(step, 2)} kg more.` };
  if (heaviest.every((s) => s.reps < low) && weight > step) return { weight: weight - step, change: -step, why: `Under ${low} reps last time, so ${fmt(step, 2)} kg less.` };
  return { weight, change: 0, why: `More weight once every set reaches ${high}.` };
}
