import { addDays, daysBetween, weekStart } from './dates.js';
import { fmt } from './format.js';

/** Estimated one-rep max (Epley). */
export const oneRepMax = (weight, reps) => (reps < 1 ? 0 : reps === 1 ? weight : weight * (1 + reps / 30));

export const volume = (sets) => sets.reduce((total, s) => total + s.weight * s.reps, 0);

/** Consecutive sets of one exercise belong together: [a, a, b] -> [{exercise: a, sets: 2}, {exercise: b, sets: 1}] */
export const groupSets = (sets) => {
  const groups = [];
  for (const { exercise, weight, reps } of sets) {
    if (groups.at(-1)?.exercise !== exercise) groups.push({ exercise, sets: [] });
    groups.at(-1).sets.push({ weight, reps });
  }
  return groups;
};

/** Best set of every exercise, judged by estimated 1RM (by reps for bodyweight), strongest first. */
export const records = (workouts) => {
  const best = new Map();
  for (const w of workouts) {
    for (const s of w.sets) {
      const max = oneRepMax(s.weight, s.reps);
      const old = best.get(s.exercise);
      if (!old || max > old.max || (max === old.max && s.reps > old.reps)) {
        best.set(s.exercise, { exercise: s.exercise, weight: s.weight, reps: s.reps, max, date: w.date });
      }
    }
  }
  return [...best.values()].sort((a, b) => b.max - a.max);
};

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

/** "62.5×9", or only the reps without a weight. */
export const setText = (s) => (s.weight ? `${fmt(s.weight, 2)}×${s.reps}` : String(s.reps));
