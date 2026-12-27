import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nextSession, planWeek, whenOf } from './training.js';

const session = (id, weekday, type, title, more) => ({ id, weekday, type, title, startsOn: '2026-12-28', ...more });
const sessions = [
  session(1, 1, 'STRENGTH', 'Training A'),
  session(2, 2, 'RUN', 'Easy run'),
  session(4, 3, 'RUN', 'Intervals', { part: 'EVENING' }),
  session(3, 3, 'STRENGTH', 'Training B', { part: 'MORNING' }),
  session(5, 5, 'STRENGTH', 'Training C', { startsAt: '07:30:00' }),
  session(6, 6, 'RUN', 'Long run'),
];
const lift = (date, name) => ({ date, name });
const run = (startTime, more) => ({ type: 'RUN', name: 'Evening run', startTime: `${startTime}:00`, ...more });
const week = (today, workouts = [], activities = []) => planWeek('2026-12-30', { sessions, workouts, activities }, today);
const states = (list) => Object.fromEntries(list.map((e) => [e.title, e.record ? `${e.state} ${e.record.day.slice(8)}` : e.state]));

test('the week follows the plan from its first to its last day', () => {
  assert.deepEqual(week('2026-12-29').map((e) => [e.day.slice(5), e.title]), [
    ['12-28', 'Training A'], ['12-29', 'Easy run'], ['12-30', 'Training B'], ['12-30', 'Intervals'], ['01-01', 'Training C'], ['01-02', 'Long run']]);
  assert.deepEqual(planWeek('2026-12-27', { sessions, workouts: [], activities: [] }), []);
  const short = [session(1, 1, 'RUN', 'Easy run', { endsOn: '2027-01-04' })];
  assert.equal(planWeek('2027-01-04', { sessions: short, workouts: [], activities: [] }).length, 1);
  assert.equal(planWeek('2027-01-11', { sessions: short, workouts: [], activities: [] }).length, 0);
});

test('what was done ticks off the plan, also a day later or in another order', () => {
  assert.deepEqual(states(week('2026-12-30')), { 'Training A': 'missed', 'Easy run': 'missed', 'Training B': 'today', Intervals: 'today', 'Training C': 'ahead', 'Long run': 'ahead' });
  // B on Monday and A on Wednesday; the long run a day late; Friday's gym session only on Strava.
  assert.deepEqual(states(week('2027-01-03',
    [lift('2026-12-28', 'Training B'), lift('2026-12-30', 'Training A')],
    [run('2026-12-29T18:00'), run('2026-12-30T19:00'), run('2027-01-03T10:00'), run('2027-01-01T08:00', { type: 'STRENGTH' })])),
  { 'Training A': 'done 30', 'Easy run': 'done 29', 'Training B': 'done 28', Intervals: 'done 30', 'Training C': 'done 01', 'Long run': 'done 03' });
});

test('one record ticks off one session, and a run never counts for a later day', () => {
  assert.deepEqual(states(week('2027-01-01', [], [run('2026-12-31T18:00')])),
    { 'Training A': 'missed', 'Easy run': 'missed', 'Training B': 'missed', Intervals: 'done 31', 'Training C': 'today', 'Long run': 'ahead' });
  // The same gym session logged here and recorded by a watch must not count for Training B as well.
  const both = week('2026-12-31', [lift('2026-12-28', 'Training A')], [run('2026-12-28T17:00', { type: 'STRENGTH' })]);
  assert.equal(states(both)['Training A'], 'done 28');
  assert.equal(states(both)['Training B'], 'missed');
});

test('the next session of a type, and the time of day in words', () => {
  const lists = { sessions, workouts: [lift('2026-12-28', 'Training A')], activities: [] };
  assert.equal(nextSession('STRENGTH', lists, '2026-12-28').title, 'Training B');
  assert.equal(nextSession('RUN', lists, '2027-01-03').day, '2027-01-05');
  assert.deepEqual(sessions.map(whenOf), ['', '', 'Evening', 'Morning', '07:30', '']);
});
