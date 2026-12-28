import { addDays, daysBetween, weekStart } from './dates.js';
import { HOLDS, ONE_SIDE } from './catalog.js';
import { clock, fmt } from './format.js';

/** Estimated one-rep max (Epley). */
export const oneRepMax = (weight, reps) => (reps < 1 ? 0 : reps === 1 ? weight : weight * (1 + reps / 30));

/** The setting that says how an exercise is counted: "side", "hands", "side hands" or "once". Names in the database are not endless. */
export const countKey = (exercise) => `lift.${exercise}`.slice(0, 200);

/**
 * What is written down is only half of what was lifted when the reps are those of one arm or leg (`side`), or when the weight
 * is that of one of two dumbbells (`hands`).
 */
export function countOf(exercise, settings) {
  const saved = settings[countKey(exercise)] ?? (ONE_SIDE.has(exercise) ? 'side' : 'once');
  const [side, hands] = ['side', 'hands'].map((word) => saved.split(' ').includes(word));
  return { side, hands, times: (side ? 2 : 1) * (hands ? 2 : 1), text: [side && 'each side', hands && 'two dumbbells'].filter(Boolean).join(', ') };
}

/** Kilograms lifted in all. */
export const volume = (sets, settings) => sets.reduce((total, s) => total + s.weight * s.reps * countOf(s.exercise, settings).times, 0);

/** Fewer than this of an exercise that is held are repetitions of it, not seconds. */
export const SHORTEST_HOLD = 15;
/**
 * How long a set was held, or 0 when it was counted in reps. Before there were seconds, a plank was written down as reps.
 */
export const holdOf = ({ exercise, weight, reps, seconds }) => seconds || (HOLDS.has(exercise) && !weight && reps >= SHORTEST_HOLD ? reps : 0);

/** Consecutive sets of one exercise belong together: [a, a, b] -> [{exercise: a, sets: 2}, {exercise: b, sets: 1}] */
export const groupSets = (sets) => {
  const groups = [];
  for (const set of sets) {
    const { exercise, weight, reps } = set;
    const seconds = holdOf(set);
    if (groups.at(-1)?.exercise !== exercise) groups.push({ exercise, sets: [] });
    groups.at(-1).sets.push(seconds ? { weight, reps: 0, seconds } : { weight, reps });
  }
  return groups;
};

/** Best set of every exercise, judged by estimated 1RM (by seconds or reps without a weight), strongest first. */
export const records = (workouts) => {
  const best = new Map();
  for (const w of workouts) {
    for (const s of w.sets) {
      const seconds = holdOf(s);
      const mine = { exercise: s.exercise, weight: s.weight, reps: seconds ? 0 : s.reps, seconds, max: seconds ? 0 : oneRepMax(s.weight, s.reps), date: w.date };
      if (gain(mine, best.get(s.exercise)) > 1) best.set(s.exercise, mine);
    }
  }
  return [...best.values()].sort((a, b) => b.max - a.max);
};

/** How many times better one record is than another of the same exercise. */
export function gain(a, b) {
  if (!b) return Infinity;
  const key = ['max', 'seconds', 'reps'].find((k) => a[k] || b[k]);
  return key ? a[key] / b[key] : 1;
}

export const RACES = [
  { km: 5, label: '5 km' },
  { km: 10, label: '10 km' },
  { km: 21.0975, label: 'Half marathon' },
  { km: 42.195, label: 'Marathon' },
];

/** Riegel's formula: the time over one distance predicted from a time over another. */
export const predictTime = (seconds, fromKm, toKm) => seconds * (toKm / fromKm) ** 1.06;

/** Best time per race distance, taken as the average pace of every run at least that long. */
export const bestTimes = (runs) =>
  RACES.map(({ km, label }) => {
    let best = null;
    for (const r of runs) {
      if (!r.distanceM || r.distanceM < km * 1000 * 0.995) continue;
      const seconds = Math.min(r.durationS, (r.durationS * km * 1000) / r.distanceM);
      if (!best || seconds < best.seconds) best = { seconds, date: r.startTime.slice(0, 10) };
    }
    return { km, label, best };
  });

/** Predictions from the run that promises the most, among runs of 3 km or longer. */
export const racePredictions = (runs) => {
  const long = runs.filter((r) => r.distanceM >= 3000 && r.durationS > 0);
  if (!long.length) return null;
  const tenK = (r) => predictTime(r.durationS, r.distanceM / 1000, 10);
  const base = long.reduce((a, b) => (tenK(b) < tenK(a) ? b : a));
  return { base, times: RACES.map(({ km, label }) => ({ label, km, seconds: predictTime(base.durationS, base.distanceM / 1000, km) })) };
};

/** Consecutive done days up to today; a day that is not over yet does not break the streak. */
export const dayStreak = (days, today) => {
  const done = new Set(days);
  let day = done.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (done.has(day)) {
    count++;
    day = addDays(day, -1);
  }
  return count;
};

/** Consecutive weeks in which the weekly target was met; the current week counts only once it is met. */
export const weekStreak = (days, target, today) => {
  const perWeek = new Map();
  for (const d of days) perWeek.set(weekStart(d), (perWeek.get(weekStart(d)) ?? 0) + 1);
  const met = (week) => (perWeek.get(week) ?? 0) >= target;
  let week = weekStart(today);
  if (!met(week)) week = addDays(week, -7);
  let count = 0;
  while (met(week)) {
    count++;
    week = addDays(week, -7);
  }
  return count;
};

/** Rolling mean over the measurements of the previous 7 days; smooths out daily weight noise. Oldest first. */
export const weightTrend = (metrics) => {
  const rows = metrics.filter((m) => m.weight).sort((a, b) => a.date.localeCompare(b.date));
  return rows.map((m, i) => {
    const from = addDays(m.date, -6);
    const window = rows.slice(0, i + 1).filter((r) => r.date >= from);
    return { date: m.date, weight: m.weight, trend: window.reduce((t, r) => t + r.weight, 0) / window.length };
  });
};

/** Change of the 7-day average over about `days`; null when there is no measurement from around that time. */
export const weightChange = (trend, days) => {
  const last = trend.at(-1);
  const before = last && trend.filter((r) => r.date <= addDays(last.date, -days)).at(-1);
  return before && before.date >= addDays(last.date, -days * 1.5 - 7) ? last.trend - before.trend : null;
};

/** Kilograms per week: the slope of a line fitted to the last four weeks. Needs 3 measurements over a week or more. */
export const weightPace = (trend) => {
  const last = trend.at(-1);
  const rows = trend.filter((r) => r.date > addDays(last?.date ?? '2000-01-01', -28)).map((r) => ({ x: daysBetween(last.date, r.date) / 7, y: r.weight }));
  if (rows.length < 3 || rows.at(-1).x - rows[0].x < 1) return null;
  const mean = (pick) => rows.reduce((t, r) => t + pick(r), 0) / rows.length;
  const [mx, my] = [mean((r) => r.x), mean((r) => r.y)];
  return mean((r) => (r.x - mx) * (r.y - my)) / mean((r) => (r.x - mx) ** 2);
};

/** The day on which the goal is reached at the current pace; null when moving away from it or not within two years. */
export const goalDate = (trend, goal) => {
  const pace = weightPace(trend);
  const left = goal - (trend.at(-1)?.trend ?? goal);
  if (!pace || !left || Math.sign(pace) !== Math.sign(left) || left / pace > 104) return null;
  return addDays(trend.at(-1).date, Math.ceil((left / pace) * 7));
};

/** Average weight of every week with a measurement, newest first, with the change from the week before it. */
export const weightByWeek = (metrics) => {
  const weeks = new Map();
  for (const m of metrics) weeks.set(weekStart(m.date), [...(weeks.get(weekStart(m.date)) ?? []), m.weight]);
  const rows = [...weeks].sort(([a], [b]) => a.localeCompare(b)).map(([monday, w]) => ({ monday, count: w.length, mean: w.reduce((t, x) => t + x, 0) / w.length }));
  return rows.map((r, i) => ({ ...r, change: i ? r.mean - rows[i - 1].mean : null })).reverse();
};

/** 45 -> "45 s", 150 -> "2:30" */
export const holdText = (seconds) => (seconds < 120 ? `${seconds} s` : clock(seconds));
/** "45" or "1:30" -> seconds, or null. */
export const parseHold = (text) => {
  const [, m, s] = /^\s*(?:(\d{1,2}):)?(\d{1,4})\s*s?\s*$/.exec(text ?? '') ?? [];
  return s && !(m && s > 59) ? Number(m ?? 0) * 60 + Number(s) || null : null;
};

/** "62.5×9", only the reps without a weight, or how long it was held. */
export const setText = (s) => (s.seconds ? holdText(s.seconds) : s.weight ? `${fmt(s.weight, 2)}×${s.reps}` : String(s.reps));
/** The same standing alone, where a mere number would say little. */
export const bestText = (s) => (s.seconds || s.weight ? setText(s) : `${s.reps} reps`);
