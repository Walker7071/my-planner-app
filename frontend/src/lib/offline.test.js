import assert from 'node:assert/strict';
import test from 'node:test';
import { applyChange, temporaryId, withIds } from './offline.js';
import { nextDue } from './repeat.js';

const AT = new Date('2027-01-06T10:00:00').getTime();
const lists = () => ({
  tasks: [{ id: 1, title: 'Groceries', status: 'TODO', repeat: 'NONE', completedAt: null }, { id: 2, title: 'Stretch', status: 'TODO', repeat: 'DAILY', dueDate: '2027-01-06T18:00:00', repeatFrom: null }],
  habits: [{ id: 1, name: 'Reading', weeklyTarget: 7, days: ['2027-01-05'] }],
  body: [{ id: 1, date: '2027-01-05', weight: 81 }],
  days: [{ date: '2027-01-05', mood: 4, note: 'Good run' }],
  courses: [{ id: 1, name: 'Databases' }], exams: [{ id: 1, courseId: 1 }, { id: 2, courseId: null }],
  activities: [{ id: 1, name: 'Run', stravaId: '77' }],
  'workout-plans': [{ id: 1, name: 'Push' }], 'training-sessions': [{ id: 1, type: 'STRENGTH', title: 'Push' }, { id: 2, type: 'RUN', title: 'Push' }],
  settings: { weightGoal: '78', height: '181' },
});
const after = (method, path, body, temp) => applyChange(lists(), { method, path, body, temp, at: AT });

test('a change on the phone looks like the answer of the computer', () => {
  const given = lists();
  assert.deepEqual(applyChange(given, { method: 'POST', path: 'tasks', body: { title: 'Bread', status: 'TODO' }, temp: 1e15, at: AT }).tasks.at(-1), { id: 1e15, title: 'Bread', status: 'TODO', completedAt: null });
  assert.deepEqual(given, lists(), 'the lists before it are left alone');
  assert.equal(after('PUT', 'tasks/1', { title: 'Groceries', status: 'DONE', repeat: 'NONE' }).tasks[0].completedAt, '2027-01-06T10:00:00');
  assert.equal(after('PUT', 'tasks/2', { title: 'Stretch', status: 'DONE', repeat: 'DAILY' }).tasks[1].repeat, 'NONE');
  assert.equal(after('POST', 'tasks/2/skip').tasks[1].dueDate > '2027-01-06', true);
  assert.deepEqual(after('DELETE', 'tasks/1').tasks.map((x) => x.id), [2]);
  // Undoing the deletion of an activity from Strava puts it back under its own id.
  assert.deepEqual(applyChange({ activities: [] }, { method: 'PUT', path: 'activities/1', body: { name: 'Run', stravaId: '77' } }).activities, [{ id: 1, name: 'Run', stravaId: '77' }]);
});

test('what the computer keeps to itself stays as it was', () => {
  assert.deepEqual(after('PUT', 'habits/1', { name: 'Books', weeklyTarget: 5, days: [] }).habits, [{ id: 1, name: 'Books', weeklyTarget: 5, days: ['2027-01-05'] }]);
  assert.deepEqual(after('PUT', 'habits/1/days/2027-01-06').habits[0].days, ['2027-01-05', '2027-01-06']);
  assert.deepEqual(after('PUT', 'habits/1/days/2027-01-05').habits[0].days, ['2027-01-05']);
  assert.deepEqual(after('DELETE', 'habits/1/days/2027-01-05').habits[0].days, []);
  assert.equal(after('PUT', 'activities/1', { name: 'Easy run', stravaId: 'x' }).activities[0].stravaId, '77');
  assert.deepEqual(after('POST', 'body', { date: '2027-01-05', weight: 80.5 }, 1e15).body, [{ id: 1e15, date: '2027-01-05', weight: 80.5 }]);
  assert.deepEqual(after('PUT', 'days/2027-01-05', { mood: 0 }).days, [{ date: '2027-01-05', mood: null, note: 'Good run' }]);
  assert.deepEqual(after('PUT', 'days/2027-01-06', { note: 'Rest' }).days[1], { date: '2027-01-06', mood: null, note: 'Rest' });
  assert.deepEqual(after('PUT', 'settings', { weightGoal: '', height: '182' }).settings, { height: '182' });
  assert.deepEqual(after('DELETE', 'courses/1').exams.map((e) => e.id), [2]);
  assert.deepEqual(after('PUT', 'workout-plans/1', { name: 'Chest' })['training-sessions'].map((s) => s.title), ['Chest', 'Push']);
  assert.deepEqual(after('PUT', 'habits/9/days/2027-01-06'), lists(), 'a habit that is gone');
});

test('temporary ids are the newest ones and give way to those of the computer', () => {
  const first = temporaryId();
  const second = temporaryId(first);
  assert.ok(second > first && Number.isSafeInteger(second) && String(first).length === 16);
  assert.equal(withIds(`workouts/${first}`, { [first]: 12 }), 'workouts/12');
  assert.equal(withIds(`{"courseId":${second},"n":100}`, { [first]: 12 }), `{"courseId":${second},"n":100}`);
});

test('a repeating task goes on to the next date that is not over', () => {
  const now = '2027-01-31T12:00:00';
  assert.equal(nextDue({ repeat: 'DAILY', dueDate: '2027-01-31T18:00:00' }, now), '2027-02-01T18:00:00');
  assert.equal(nextDue({ repeat: 'WEEKLY', dueDate: '2027-01-10T18:00:00' }, now), '2027-01-31T18:00:00');
  assert.equal(nextDue({ repeat: 'MONTHLY', dueDate: '2027-01-31T00:00:00' }, now), '2027-02-28T00:00:00');
  assert.equal(nextDue({ repeat: 'DAILY', repeatFrom: '2027-01-31T07:00:00', dueDate: '2027-01-31T18:00:00' }, now), '2027-02-01T07:00:00');
});
