import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bestTimes, countKey, countOf, dayStreak, goalDate, groupSets, oneRepMax, parseHold, predictTime, racePredictions, records, setText, volume, weekStreak, weightByWeek, weightChange, weightPace, weightTrend } from './fitness.js';
import { addDays, addMonths, weekStart } from './dates.js';
import { axisTicks, clock, hours, num, parseClock, signed } from './format.js';

test('one-rep max', () => {
  assert.equal(oneRepMax(100, 1), 100);
  assert.equal(oneRepMax(90, 10), 120);
  assert.equal(oneRepMax(90, 0), 0);
});

test('what is done with one side at a time or with two dumbbells counts more than once', () => {
  const sets = [{ exercise: 'Bulgarian split squat', weight: 25, reps: 10 }, { exercise: 'Bench press', weight: 80, reps: 5 }, { exercise: 'Plank', weight: 0, reps: 0, seconds: 45 }];
  assert.equal(volume(sets, {}), 500 + 400);
  assert.equal(volume(sets, { [countKey('Bench press')]: 'hands' }), 500 + 800);
  assert.equal(volume(sets, { [countKey('Bulgarian split squat')]: 'side hands' }), 1000 + 400);
  assert.equal(volume(sets, { [countKey('Bulgarian split squat')]: 'once' }), 250 + 400);
  assert.deepEqual(countOf('Bulgarian split squat', {}), { side: true, hands: false, times: 2, text: 'each side' });
  assert.equal(countOf('Squat', { [countKey('Squat')]: 'side hands' }).text, 'each side, two dumbbells');
  assert.equal(countKey('x'.repeat(255)).length, 200);
});

test('sets are grouped only when consecutive', () => {
  const s = (exercise) => ({ exercise, weight: 1, reps: 1 });
  assert.deepEqual(groupSets([s('a'), s('a'), s('b'), s('a')]).map((g) => [g.exercise, g.sets.length]), [['a', 2], ['b', 1], ['a', 1]]);
});

test('records use estimated max, and reps for bodyweight', () => {
  const r = records([
    { date: '2026-01-01', sets: [{ exercise: 'squat', weight: 100, reps: 5 }, { exercise: 'dips', weight: 0, reps: 8 }] },
    { date: '2026-02-01', sets: [{ exercise: 'squat', weight: 110, reps: 1 }, { exercise: 'dips', weight: 0, reps: 12 }] },
  ]);
  assert.equal(r[0].weight, 100);
  assert.equal(r.find((x) => x.exercise === 'dips').reps, 12);
});

test('best times and race predictions', () => {
  const run = { startTime: '2026-05-01T08:00:00', distanceM: 10000, durationS: 3000 };
  const best = bestTimes([run]);
  assert.equal(best[0].best.seconds, 1500);
  assert.equal(best[1].best.seconds, 3000);
  assert.equal(best[2].best, null);
  assert.equal(clock(predictTime(3000, 10, 21.0975)), '1:50:19');
  assert.equal(racePredictions([{ ...run, distanceM: 2000 }]), null);
});

test('streaks tolerate an unfinished today', () => {
  assert.equal(dayStreak(['2026-12-23', '2026-12-24'], '2026-12-25'), 2);
  assert.equal(dayStreak(['2026-12-22'], '2026-12-25'), 0);
  // Weeks of 7 and 14 December have two days each; the current week has one so far.
  assert.equal(weekStreak(['2026-12-07', '2026-12-08', '2026-12-14', '2026-12-20', '2026-12-21'], 2, '2026-12-25'), 2);
});

test('weight trend averages the last seven days', () => {
  const t = weightTrend([{ date: '2026-12-20', weight: 80 }, { date: '2026-12-01', weight: 90 }, { date: '2026-12-22', weight: 82 }]);
  assert.deepEqual(t.map((x) => x.trend), [90, 80, 81]);
});

test('weight statistics: change, pace, goal and weekly means', () => {
  // Half a kilogram less every week, measured on Mondays from 2 November to 21 December.
  const rows = Array.from({ length: 8 }, (_, i) => ({ date: addDays('2026-11-02', i * 7), weight: 84 - i * 0.5 }));
  const t = weightTrend(rows);
  assert.equal(weightChange(t, 7), -0.5);
  assert.equal(weightChange(t, 28), -2);
  assert.equal(weightChange(t, 90), null);
  assert.ok(Math.abs(weightPace(t) + 0.5) < 1e-9);
  assert.equal(goalDate(t, 79.5), '2027-01-04');
  assert.equal(goalDate(t, 85), null);
  assert.equal(weightPace(t.slice(0, 2)), null);
  assert.equal(weightPace([]), null);
  assert.equal(goalDate([], 80), null);
  const weeks = weightByWeek([...rows, { date: '2026-12-23', weight: 81.5 }]);
  assert.deepEqual(weeks[0], { monday: '2026-12-21', count: 2, mean: 81, change: 0 });
  assert.equal(weeks.at(-1).change, null);
});

test('calendar arithmetic survives month ends and clock changes', () => {
  assert.equal(weekStart('2026-12-27'), '2026-12-21');
  assert.equal(addDays('2026-03-28', 2), '2026-03-30');
  assert.equal(addMonths('2026-01-31', 1), '2026-02-01');
});

test('axis ticks are even and cover the range', () => {
  assert.deepEqual(axisTicks(0, 47), [0, 10, 20, 30, 40, 50]);
  assert.deepEqual(axisTicks(129.5, 152.8), [120, 130, 140, 150, 160]);
  assert.deepEqual(axisTicks(317, 372, [15, 30, 60]), [315, 330, 345, 360, 375]);
  assert.deepEqual(axisTicks(80, 80), [80, 80.1]);
});

test('numbers and durations typed by people', () => {
  assert.equal(num('82,5'), 82.5);
  assert.equal(num(''), null);
  assert.equal(num('abc'), null);
  assert.equal(parseClock('1:45:30'), 6330);
  assert.equal(parseClock('45'), 2700);
  assert.equal(parseClock('45:75'), null);
  assert.equal(parseClock('x'), null);
  assert.equal(clock(3725), '1:02:05');
  assert.equal(hours(27000), '7:30');
  assert.equal(signed(-1.24), '\u22121.2');
  assert.equal(signed(0.04), '0');
});

test('seconds are typed as a number or a clock and shown in words', () => {
  assert.deepEqual(['45', ' 1:30 ', '90 s', '1:75', '0', 'long', '', undefined].map(parseHold), [45, 90, 90, null, null, null, null, null]);
  assert.deepEqual([{ seconds: 45 }, { seconds: 150 }, { weight: 62.5, reps: 9 }, { weight: 0, reps: 12 }].map(setText), ['45 s', '2:30', '62.5×9', '12']);
});

test('the best hold is the longest, and an old plank in reps counts as seconds', () => {
  const plank = (rest) => ({ exercise: 'Plank', weight: 0, reps: 0, ...rest });
  const [best] = records([{ date: '2026-01-01', sets: [plank({ reps: 60 })] }, { date: '2026-02-01', sets: [plank({ seconds: 50 }), plank({ reps: 8 })] }]);
  assert.deepEqual([best.seconds, best.reps, best.date], [60, 0, '2026-01-01']);
  assert.deepEqual(groupSets([plank({ reps: 60 }), plank({ seconds: 50 })])[0].sets, [{ weight: 0, reps: 0, seconds: 60 }, { weight: 0, reps: 0, seconds: 50 }]);
});
