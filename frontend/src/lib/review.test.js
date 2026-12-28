import assert from 'node:assert/strict';
import { test } from 'node:test';
import { weekAhead, weekFigures, weekRecords } from './review.js';

const MONDAY = '2027-01-04';
const set = (exercise, weight, reps) => ({ exercise, weight, reps });
const run = (startTime, km, durationS = 1800) => ({ type: 'RUN', startTime: `${startTime}T18:00:00`, distanceM: km * 1000, durationS });
const lists = {
  sessions: [
    { id: 1, weekday: 1, type: 'STRENGTH', title: 'Push', startsOn: '2026-12-28', moves: [] },
    { id: 2, weekday: 2, type: 'RUN', title: 'Easy run', distanceKm: 6, startsOn: '2026-12-28', moves: [] },
    { id: 3, weekday: 4, type: 'RUN', title: 'Long run', distanceKm: 12, startsOn: '2026-12-28', moves: [{ date: '2027-01-07', toDate: '2027-01-07', skipped: true }] },
  ],
  workouts: [
    { id: 1, date: '2026-12-28', name: 'Push', sets: [set('Bench press', 80, 5), set('Squat', 100, 5)] },
    { id: 2, date: MONDAY, name: 'Push', durationMin: 60, sets: [set('Bench press', 82.5, 5), set('Squat', 95, 5), set('Dips', 10, 8)] },
  ],
  activities: [run('2026-12-29', 8), run('2027-01-05', 10), { type: 'STRENGTH', startTime: `${MONDAY}T17:00:00`, durationS: 4500 }],
  timeOff: [], exams: [{ id: 1, title: 'Algebra', startsAt: '2027-01-14T09:00:00' }, { id: 2, title: 'Later', startsAt: '2027-01-20T09:00:00' }],
  tasks: [
    { id: 1, title: 'Done', status: 'DONE', completedAt: '2027-01-05T10:00:00', dueDate: '2027-01-05T00:00:00' },
    { id: 2, title: 'Left', status: 'TODO', dueDate: '2027-01-06T00:00:00' }, { id: 3, title: 'Report', status: 'TODO', dueDate: '2027-01-12T00:00:00' }, { id: 4, title: 'Some day', status: 'TODO', dueDate: null },
  ],
  body: [{ date: '2027-01-04', weight: 80 }, { date: '2027-01-06', weight: 79 }], focus: [{ finishedAt: '2027-01-05T12:00:00', minutes: 50 }],
  habits: [{ weeklyTarget: 2, days: ['2027-01-04', '2027-01-05', '2027-01-06'] }, { weeklyTarget: 2, days: ['2027-01-04'] }, { weeklyTarget: 7, days: ['2027-01-12'] }],
  days: [{ date: '2027-01-05', mood: 4 }], courses: [{ id: 1, name: 'Databases', classes: [{ weekday: 1, startsAt: '10:00:00', endsAt: '11:30:00', weeks: 'ALL' }] }], settings: {},
};

test('the figures of a week', () => {
  const week = weekFigures(MONDAY, lists, '2027-01-10');
  assert.deepEqual([week.done, week.plan.length, week.skipped.length], [2, 2, 1]);
  assert.deepEqual([week.km, week.lifted, week.weight, week.focusMin, week.tasks], [10, 82.5 * 5 + 95 * 5 + 80, 79.5, 50, 1]);
  assert.equal(weekFigures(MONDAY, { ...lists, settings: { 'lift.Dips': 'side' } }, '2027-01-10').lifted, week.lifted + 80);
  assert.equal(week.trainingMin, 75 + 30); // the watch says 75 minutes in the gym, not 60 and 75
  assert.equal(week.habits, 3 / 4); // a habit started later does not count yet, one tick too many does not either
  assert.deepEqual(week.moods.map((m) => m.mood), [null, 4, null, null, null, null, null]);
  const empty = weekFigures('2026-11-02', lists, '2027-01-10');
  assert.deepEqual([empty.weight, empty.habits, empty.plan.length], [null, null, 0]);
});

test('records are better than everything before, and first times are none', () => {
  const { lifts, distances } = weekRecords(MONDAY, lists);
  assert.deepEqual(lifts.map((r) => [r.exercise, r.weight, r.before.weight]), [['Bench press', 82.5, 80]]);
  assert.deepEqual(distances, [{ type: 'RUN', km: 10, before: 8 }]);
  assert.deepEqual(weekRecords('2026-12-28', lists), { lifts: [], distances: [] });
});

test('the week after: exams, tasks, what is late and the plan', () => {
  const ahead = weekAhead(MONDAY, lists, '2027-01-10');
  assert.deepEqual([ahead.exams, ahead.tasks, ahead.late].map((l) => l.map((x) => x.title)), [['Algebra'], ['Report'], ['Left']]);
  assert.deepEqual([ahead.gym, ahead.other, ahead.km, ahead.classMin], [1, 2, 18, 90]);
});
