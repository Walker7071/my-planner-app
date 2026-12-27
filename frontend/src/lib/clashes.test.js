import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clashesOn } from './clashes.js';
import { weekDays } from './dates.js';

const MONDAY = '2027-01-04';
const week = weekDays(MONDAY);
const lab = (weekday, startsAt, endsAt) => ({ weekday, startsAt: `${startsAt}:00`, endsAt: `${endsAt}:00`, kind: 'LAB', weeks: 'ALL' });
const course = (...classes) => ({ id: 1, name: 'Databases', classes, cancelled: [] });
const session = (id, weekday, more) => ({ id, weekday, type: 'STRENGTH', title: `Session ${id}`, durationMin: 90, startsOn: '2026-12-28', moves: [], ...more });
const lists = (more) => ({ courses: [], exams: [], tasks: [], sessions: [], workouts: [], activities: [], timeOff: [], settings: {}, ...more });
const found = (all, today = MONDAY, minute = 0) => clashesOn(week, all, today, minute).map((c) => [c.entry.title, c.other.title, c.to && `${c.to.day.slice(8)} ${c.to.from / 60}`]);

test('a morning workout needs time to get to the first class', () => {
  const all = (from, to) => lists({ courses: [course(lab(5, from, to))], sessions: [session(1, 5, { part: 'MORNING' })] });
  assert.deepEqual(found(all('09:45', '11:15')), [['Session 1', 'Databases', '08 7.75']]); // 7:45 to 9:15, then half an hour
  assert.deepEqual(found(all('10:00', '11:30')), []);
});

test('at a set hour only a real overlap counts', () => {
  const all = (startsAt) => lists({ courses: [course(lab(3, '18:30', '20:00'))], sessions: [session(1, 3, { startsAt })] });
  assert.deepEqual(found(all('17:00:00')), []);
  assert.deepEqual(found(all('17:15:00')), [['Session 1', 'Databases', '06 16.5']]);
  assert.deepEqual(found(all('17:15:00'), '2027-01-07'), []); // that day is over
  assert.deepEqual(found(all('17:15:00'), '2027-01-06', 18 * 60), []); // and so is that hour
});

test('a full day sends the workout to the nearest day of the week without training', () => {
  const all = lists({
    courses: [course(lab(3, '07:00', '21:30'))],
    sessions: [session(1, 3, { startsAt: '18:00:00' }), session(2, 2, { startsAt: '18:00:00' })],
    tasks: [{ id: 1, title: 'Dentist', status: 'TODO', dueDate: '2027-01-07T18:30:00', durationMin: 30 }],
  });
  assert.deepEqual(found(all), [['Session 1', 'Databases', '07 17']]); // Thursday, over before the dentist
  assert.deepEqual(found({ ...all, timeOff: [{ id: 1, startsOn: '2027-01-07', endsOn: '2027-01-08' }] }), [['Session 1', 'Databases', '04 18']]);
  assert.deepEqual(found({ ...all, timeOff: [{ id: 1, startsOn: '2027-01-07', endsOn: '2027-01-10' }] }, '2027-01-06'), [['Session 1', 'Databases', null]]);
});

test('two workouts that meet are one clash, and a cancelled class is none', () => {
  const two = [session(1, 1, { startsAt: '18:00:00' }), session(2, 1, { startsAt: '19:00:00', type: 'RUN' })];
  assert.deepEqual(found(lists({ sessions: two })), [['Session 2', 'Session 1', '04 20']]);
  const cancelled = { ...course(lab(1, '18:00', '19:30')), cancelled: [{ date: MONDAY, startsAt: '18:00:00' }] };
  assert.deepEqual(found(lists({ courses: [cancelled], sessions: [two[0]] })), []);
});
