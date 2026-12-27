import assert from 'node:assert/strict';
import { test } from 'node:test';
import { leadOf, remindersAhead } from './reminders.js';

const MONDAY = '2027-01-04';
const EARLY = `${MONDAY}T06:00:00`;
const lab = (weekday, startsAt, endsAt, room) => ({ weekday, startsAt: `${startsAt}:00`, endsAt: `${endsAt}:00`, kind: 'LAB', weeks: 'ALL', room });
const lists = (more) => ({ courses: [], exams: [], tasks: [], sessions: [], workouts: [], activities: [], timeOff: [], settings: {}, ...more });
const course = (...classes) => ({ id: 1, name: 'Databases', classes, cancelled: [] });
const on = (day, all, now = EARLY) => remindersAhead(all, now, MONDAY).filter((r) => r.until.startsWith(day)).map((r) => [r.at.slice(5, 16), r.title, r.text]);

test('classes: before the first one and after every longer break', () => {
  const all = lists({ courses: [course(lab(1, '08:15', '09:45', 'A1'), lab(1, '10:00', '11:30'), lab(1, '12:30', '14:00'))] });
  assert.deepEqual(on(MONDAY, all), [['01-04T07:45', 'Databases', 'At 08:15, Lab, A1'], ['01-04T12:00', 'Databases', 'At 12:30, Lab']]);
  assert.deepEqual(on(MONDAY, all, `${MONDAY}T08:15:00`), [['01-04T12:00', 'Databases', 'At 12:30, Lab']]); // the first one has begun
  assert.equal(remindersAhead(all, EARLY, MONDAY).length, 8); // four weeks
});

test('an exam also the evening before, across the end of a month', () => {
  const all = lists({ exams: [{ id: 1, title: 'Algebra', kind: 'EXAM', startsAt: '2027-02-01T00:30:00', room: null }] });
  assert.deepEqual(on('2027-02-01', all, EARLY), []); // four weeks end on Sunday
  assert.deepEqual(remindersAhead(all, '2027-01-20T12:00:00', '2027-01-20').map((r) => [r.at, r.title, r.text]), [
    ['2027-01-31T18:00:00', 'Tomorrow: Algebra', 'Monday 1 February, at 00:30, Exam'], ['2027-01-31T23:30:00', 'Algebra', 'At 00:30, Exam'],
  ]);
});

test('training where this week has it, tasks with an hour, each with its own lead', () => {
  const session = { id: 1, weekday: 2, type: 'RUN', title: 'Easy run', distanceKm: 6, part: 'EVENING', startsOn: '2026-12-01', moves: [{ date: '2027-01-12', toDate: '2027-01-13', startsAt: '17:00:00' }] };
  const task = (id, dueDate, status = 'TODO') => ({ id, title: `Task ${id}`, status, dueDate });
  const all = lists({ sessions: [session], tasks: [task(1, '2027-01-05T12:00:00'), task(2, '2027-01-05T00:00:00'), task(3, '2027-01-05T13:00:00', 'DONE')], settings: { remindTasks: '120' } });
  assert.deepEqual(on('2027-01-05', all), [['01-05T10:00', 'Task 1', 'At 12:00'], ['01-05T17:00', 'Easy run', 'Around 18:00, 6 km']]);
  assert.deepEqual(on('2027-01-13', all), [['01-13T16:00', 'Easy run', 'At 17:00, 6 km']]);
  assert.deepEqual(on('2027-01-12', all), []);
  assert.deepEqual(on('2027-01-05', { ...all, timeOff: [{ id: 1, startsOn: '2027-01-05', endsOn: '2027-01-06' }], settings: { remindTasks: 'off' } }), []);
});

test('a lead that was never chosen has a usual value', () => {
  assert.deepEqual([leadOf({}, 'remindClasses'), leadOf({ remindClasses: '90' }, 'remindClasses'), leadOf({ remindClasses: 'off' }, 'remindClasses')], [30, 90, null]);
});
