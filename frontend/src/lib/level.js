import { addDays, daysBetween, lastWeeks, today as currentDay, weekDays, weekStart } from './dates.js';
import { gain, records, volume } from './fitness.js';
import { sum } from './format.js';
import { planWeek, timeOffOn } from './training.js';

// Points, levels and badges. All of it is counted from what is saved, so it also covers the past, a correction corrects it,
// and the phone and the computer always agree. Nothing takes points away for a day without them.

/** Parts of life that give points, in the order in which they are shown. */
export const PARTS = ['gym', 'run', 'plan', 'mind', 'focus', 'body'];
const PER_KM = { RUN: 10, WALK: 4, BIKE: 3, SWIM: 40 };
export const XP = { workout: 100, km: PER_KM, task: 15, tasksADay: 5, habit: 10, habitsADay: 5, focusMinutes: 5, weight: 5 };

/** Points at which a level begins: every level takes 100 more than the one before it. */
export const xpFor = (level) => 50 * level * (level - 1);
export const levelOf = (xp) => Math.floor((1 + Math.sqrt(1 + xp / 12.5)) / 2);
/** Where some points stand: the level, how far into it and how much it takes in all. */
export const standing = (xp) => {
  const level = levelOf(xp);
  return { xp, level, into: xp - xpFor(level), size: 100 * level };
};

export const RANKS = [
  { level: 1, id: 'couch', name: 'Couch Escapee', tone: 'gray' }, { level: 5, id: 'warm', name: 'Warming Up', tone: 'orange' },
  { level: 10, id: 'regular', name: 'Regular', tone: 'green' }, { level: 15, id: 'grinder', name: 'Grinder', tone: 'mint' },
  { level: 20, id: 'iron', name: 'Iron Habit', tone: 'cyan' }, { level: 25, id: 'machine', name: 'Machine', tone: 'blue' },
  { level: 30, id: 'relentless', name: 'Relentless', tone: 'indigo' }, { level: 35, id: 'beast', name: 'Beast Mode', tone: 'red' },
  { level: 40, id: 'titan', name: 'Titan', tone: 'purple' }, { level: 50, id: 'legend', name: 'Legend', tone: 'yellow' },
];
export const rankOf = (level) => RANKS.findLast((r) => r.level <= level);

const byDay = (a, b) => a.day.localeCompare(b.day);

/** Everything that gave points up to `today`, oldest first: [{ day, part, xp, title }]. A daily limit keeps a day of tiny tasks from being worth more than a workout. */
export function earnings({ workouts, activities, tasks, habits, focus, body }, today = currentDay()) {
  const dayOf = (time) => time.slice(0, 10);
  /** The first `limit` of every day. */
  const limited = (list, limit) => {
    const seen = new Map();
    return list.filter(({ day }) => { seen.set(day, (seen.get(day) ?? 0) + 1); return seen.get(day) <= limit; });
  };
  const moved = activities.filter((a) => a.type !== 'STRENGTH').map((a) => ({
    day: dayOf(a.startTime), part: 'run', title: a.name || 'Activity',
    xp: Math.round(a.distanceM && PER_KM[a.type] ? (a.distanceM / 1000) * PER_KM[a.type] : a.durationS / 60),
  }));
  // The watch may have recorded the workout that is written down here as well.
  const gym = [...workouts.filter((w) => w.sets.length).map((w) => ({ day: w.date, title: w.name || 'Workout' })),
    ...activities.filter((a) => a.type === 'STRENGTH').map((a) => ({ day: dayOf(a.startTime), title: a.name || 'Workout' }))];
  const done = tasks.filter((t) => t.status === 'DONE' && t.completedAt).sort((a, b) => a.completedAt.localeCompare(b.completedAt));
  return [
    ...limited(gym, 1).map((e) => ({ ...e, part: 'gym', xp: XP.workout })),
    ...moved,
    ...limited(done.map((t) => ({ day: dayOf(t.completedAt), title: t.title })), XP.tasksADay).map((e) => ({ ...e, part: 'plan', xp: XP.task })),
    ...limited(habits.flatMap((h) => h.days.map((day) => ({ day, title: h.name }))), XP.habitsADay).map((e) => ({ ...e, part: 'mind', xp: XP.habit })),
    ...focus.map((f) => ({ day: dayOf(f.finishedAt), part: 'focus', title: f.taskTitle || 'Focus', xp: Math.floor(f.minutes / XP.focusMinutes) })),
    ...limited(body.filter((m) => m.weight).map((m) => ({ day: m.date, title: 'Weight' })), 1).map((e) => ({ ...e, part: 'body', xp: XP.weight })),
  ].filter((e) => e.xp > 0 && e.day <= today).sort(byDay);
}

/** Days in a row as events: [{ day, n }]. Days off in between, such as an illness, neither count nor break the row. */
export function rows(days, timeOff = []) {
  let [before, n] = [null, 0];
  return [...new Set(days)].sort().map((day) => {
    let next = before && addDays(before, 1);
    while (next && next < day && timeOffOn(next, timeOff)) next = addDays(next, 1);
    n = next === day ? n + 1 : 1;
    before = day;
    return { day, n };
  });
}

/** The same for weeks with training; a week with four days off or more is left out. */
export function trainingWeeks(days, timeOff = []) {
  const first = new Map();
  for (const day of [...days].sort()) if (!first.has(weekStart(day))) first.set(weekStart(day), day);
  const isOff = (monday) => weekDays(monday).filter((d) => timeOffOn(d, timeOff)).length >= 4;
  let [before, n] = [null, 0];
  return [...first].map(([monday, day]) => {
    let next = before && addDays(before, 7);
    while (next && next < monday && isOff(next)) next = addDays(next, 7);
    n = next === monday ? n + 1 : 1;
    before = monday;
    return { day, n };
  });
}

/** One event for every exercise that went better than ever before. The first time of an exercise is not a record. */
function beaten(workouts) {
  const best = new Map();
  return [...workouts].sort((a, b) => a.date.localeCompare(b.date)).flatMap((w) => records([w]).filter((r) => {
    const better = gain(r, best.get(r.exercise));
    if (better > 1) best.set(r.exercise, r);
    return better > 1 && better < Infinity;
  }).map(() => ({ day: w.date, n: 1 })));
}

/** Weeks in which everything planned was done; one session alone is not much of a plan. */
function fullWeeks(lists, today) {
  const start = lists.sessions.map((s) => s.startsOn).sort()[0];
  if (!start) return [];
  return Array.from({ length: Math.max(0, Math.floor(daysBetween(weekStart(start), today) / 7) + 1) }, (_, i) => planWeek(addDays(weekStart(start), i * 7), lists, today))
    .filter((plan) => plan.length > 1 && plan.every((e) => e.state === 'done'))
    .map((plan) => ({ day: plan.map((e) => e.record.day).sort().at(-1), n: 1 }));
}

/** How many of the five things to do in a week were done in it. */
function variety(earned) {
  const weeks = new Map();
  return earned.filter((e) => e.part !== 'body').map(({ day, part }) => {
    const week = weekStart(day);
    weeks.set(week, (weeks.get(week) ?? new Set()).add(part));
    return { day, n: weeks.get(week).size };
  });
}

/**
 * Families of badges. `events`: [{ day, n }]; they add up, or with `best` the highest one counts, or with `least` the lowest.
 * `goals`: [goal, name, what it takes], easiest first.
 */
function families(lists, earned, today) {
  const { workouts, activities, habits, tasks, focus, timeOff, settings } = lists;
  const runs = activities.filter((a) => a.type === 'RUN' && a.distanceM > 0 && a.durationS > 0).map((a) => ({ ...a, day: a.startTime.slice(0, 10), km: a.distanceM / 1000 }));
  const past = workouts.filter((w) => w.date <= today);
  const training = [...past.map((w) => w.date), ...activities.filter((a) => a.type !== 'WALK').map((a) => a.startTime.slice(0, 10))];
  // The average pace of a run that was at least this long, as in "Best times".
  const over = (km) => runs.filter((r) => r.km >= km * 0.995).map((r) => ({ day: r.day, n: Math.min(r.durationS, (r.durationS * km) / r.km) }));
  return [
    { id: 'far', part: 'run', unit: 'km', best: true, events: runs.map((r) => ({ day: r.day, n: r.km })), slack: 0.005, goals: [
      [5, 'First 5K', 'Run 5 km in one go'], [10, 'Double Digits', 'Run 10 km in one go'], [21.0975, 'Half Marathoner', 'Run a half marathon'], [42.195, 'Marathoner', 'Run a marathon']] },
    { id: 'km', part: 'run', unit: 'km', events: runs.map((r) => ({ day: r.day, n: r.km })), goals: [
      [100, 'Out of Town', 'Run 100 km in all'], [500, 'Cross Country', 'Run 500 km in all'], [1000, 'Border Crosser', 'Run 1,000 km in all']] },
    { id: 'five', part: 'run', unit: 'time', least: true, events: over(5), goals: [
      [1800, 'Quick Feet', 'Run 5 km in 30 minutes'], [1500, 'Fast Feet', 'Run 5 km in 25 minutes'], [1200, 'Winged Feet', 'Run 5 km in 20 minutes']] },
    { id: 'gym', part: 'gym', unit: 'workouts', events: past.map((w) => ({ day: w.date, n: 1 })), goals: [
      [1, 'First Rep', 'Log a workout'], [10, 'Getting Stronger', 'Log 10 workouts'], [50, 'Gym Rat', 'Log 50 workouts'], [150, 'Part of the Furniture', 'Log 150 workouts']] },
    { id: 'tons', part: 'gym', unit: 't', events: past.map((w) => ({ day: w.date, n: volume(w.sets, settings) / 1000 })), goals: [
      [10, 'Bus Lifter', 'Lift 10 tonnes in all'], [100, 'Whale Lifter', 'Lift 100 tonnes in all'], [400, 'Jumbo Lifter', 'Lift 400 tonnes in all']] },
    { id: 'pr', part: 'gym', unit: 'records', events: beaten(past), goals: [
      [1, 'Personal Best', 'Beat a record of yours'], [10, 'Record Collector', 'Beat 10 records'], [50, 'Out of Discs', 'Beat 50 records']] },
    { id: 'row', part: 'mind', unit: 'days', best: true, events: habits.flatMap((h) => rows(h.days.filter((d) => d <= today), timeOff)), goals: [
      [7, 'One Week Strong', 'Keep a habit 7 days in a row'], [30, 'Second Nature', 'Keep a habit 30 days in a row'], [100, 'Unbreakable', 'Keep a habit 100 days in a row']] },
    { id: 'ticks', part: 'mind', unit: 'ticks', events: habits.flatMap((h) => h.days.filter((d) => d <= today).map((day) => ({ day, n: 1 }))), goals: [
      [100, 'Creature of Habit', 'Tick habits off 100 times'], [500, 'Autopilot', 'Tick habits off 500 times']] },
    { id: 'tasks', part: 'plan', unit: 'tasks', events: tasks.filter((t) => t.status === 'DONE' && t.completedAt).map((t) => ({ day: t.completedAt.slice(0, 10), n: 1 })), goals: [
      [10, 'Off the List', 'Finish 10 tasks'], [100, 'Centurion', 'Finish 100 tasks'], [500, 'Nothing Left to Do', 'Finish 500 tasks']] },
    { id: 'hours', part: 'focus', unit: 'h', events: focus.map((f) => ({ day: f.finishedAt.slice(0, 10), n: f.minutes / 60 })), goals: [
      [10, 'In the Zone', 'Focus for 10 hours'], [50, 'Deep Diver', 'Focus for 50 hours'], [150, 'Monk Mode', 'Focus for 150 hours']] },
    { id: 'scale', part: 'body', unit: 'days', events: earned.filter((e) => e.part === 'body').map(({ day }) => ({ day, n: 1 })), goals: [
      [10, 'On the Record', 'Weigh yourself on 10 days'], [100, 'No Secrets', 'Weigh yourself on 100 days']] },
    { id: 'full', part: 'all', unit: 'weeks', events: fullWeeks(lists, today), goals: [
      [1, 'Perfect Week', 'Do all the training planned for a week'], [4, 'Clockwork', 'Do all the training planned in 4 weeks'], [12, 'Coach’s Dream', 'Do all the training planned in 12 weeks']] },
    { id: 'all', part: 'all', unit: 'of 5', best: true, events: variety(earned), goals: [
      [5, 'All-Rounder', 'Gym, a run, a task, a habit and focus in one week']] },
    { id: 'weeks', part: 'all', unit: 'weeks', best: true, events: trainingWeeks(training.filter((d) => d <= today), timeOff), goals: [
      [4, 'Warmed In', 'Train 4 weeks in a row'], [12, 'In Season', 'Train 12 weeks in a row'], [52, 'All Year Round', 'Train 52 weeks in a row']] },
  ];
}

/** The way to a time counts from the badge before: 27 minutes is halfway from 30 to 25, but has not begun the way to 20. */
const faster = (value, goal, before) => (before ? Math.max(0, (before - value) / (before - goal)) : goal / value);

/** All badges, each with how far it is (`share`) and the `day` on which it was earned, or null. */
export function badges(lists, earned, today = currentDay()) {
  return families(lists, earned, today).flatMap(({ id, part, unit, best, least, slack = 0, goals, events }) => {
    let value = null;
    const days = goals.map(() => null);
    for (const { day, n } of events.filter((e) => e.day <= today).sort(byDay)) {
      value = value === null ? n : least ? Math.min(value, n) : best ? Math.max(value, n) : value + n;
      // Sums of fractions end a hair below a round number.
      goals.forEach(([goal], i) => { days[i] ??= (least ? value <= goal : value >= goal * (1 - slack) - 1e-6) ? day : null; });
    }
    return goals.map(([goal, name, text], i) => ({
      id: `${id}${i + 1}`, family: id, tier: i + 1, part, unit, name, text, goal, value: value ?? (least ? null : 0), day: days[i],
      share: days[i] ? 1 : value === null ? 0 : least ? faster(value, goal, goals[i - 1]?.[0]) : value / goal,
    }));
  });
}

/** Earned ones first, the newest of them in front; then the ones that are nearest. */
export const inOrder = (list) => [...list].sort((a, b) => Boolean(b.day) - Boolean(a.day) || (b.day ?? '').localeCompare(a.day ?? '') || b.tier * Boolean(b.day) - a.tier * Boolean(a.day) || b.share - a.share);

/** Everything the page of the level shows. */
export function progressOf(lists, today = currentDay()) {
  const earned = earnings(lists, today);
  const mine = (part) => sum(earned.filter((e) => e.part === part), (e) => e.xp);
  const now = standing(sum(earned, (e) => e.xp));
  return {
    ...now,
    rank: rankOf(now.level),
    nextRank: RANKS.find((r) => r.level > now.level) ?? null,
    parts: PARTS.map((part) => ({ part, ...standing(mine(part)) })),
    today: earned.filter((e) => e.day === today),
    weeks: lastWeeks(12, today).map((monday) => ({ monday, ...Object.fromEntries(PARTS.map((part) => [part, sum(earned.filter((e) => e.part === part && weekStart(e.day) === monday), (e) => e.xp)])) })),
    badges: badges(lists, earned, today),
  };
}

const readBadges = (settings) => new Map((settings['level.badges'] ?? '').split(' ').filter((s) => /\d$/.test(s)).map((s) => [s.replace(/\d+$/, ''), Number(/\d+$/.exec(s)[0])]));

/**
 * What has been celebrated, as two settings: the level, and the highest badge of each family ("far2 km1"). What was celebrated
 * before stays there, so that something deleted and written down again does not come round a second time.
 */
export const seenOf = ({ level, badges: all }, settings = {}) => {
  const top = readBadges(settings);
  for (const b of all) if (b.day) top.set(b.family, Math.max(top.get(b.family) ?? 0, b.tier));
  return { 'level.seen': String(Math.max(level, Number(settings['level.seen'] ?? 0))), 'level.badges': [...top].map(([family, tier]) => family + tier).join(' ') || 'none' };
};

/** What is new since then: { level, badges }, or null. The very first time there is nothing to compare with, so nothing is new. */
export function news(progress, settings) {
  if (!settings['level.seen']) return null;
  const seen = readBadges(settings);
  const level = progress.level > Number(settings['level.seen']) ? progress.level : null;
  const fresh = progress.badges.filter((b) => b.day && b.tier > (seen.get(b.family) ?? 0));
  return level || fresh.length ? { level, badges: fresh } : null;
}
