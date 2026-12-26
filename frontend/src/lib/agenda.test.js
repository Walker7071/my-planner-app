import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agenda, hourOf, spell } from './agenda.js';

test('agenda puts everything with an hour in order', () => {
  const day = '2026-12-21'; // a Monday
  const list = agenda(day, {
    courses: [{ id: 1, name: 'Databases', classes: [{ weekday: 1, startsAt: '10:00:00', endsAt: '11:30:00', kind: 'LAB', room: '204', weeks: 'ALL' }] }],
    exams: [{ id: 1, title: 'Algebra', kind: 'TEST', startsAt: `${day}T08:15:00` }, { id: 2, title: 'No hour', kind: 'EXAM', startsAt: `${day}T00:00:00` }],
    tasks: [{ id: 1, title: 'Call', status: 'TODO', dueDate: `${day}T23:55:00` }, { id: 2, title: 'Done', status: 'DONE', dueDate: `${day}T09:00:00` }],
    activities: [{ id: 1, type: 'RUN', startTime: `${day}T00:05:00`, durationS: 1800, distanceM: 5000 }],
  });
  assert.deepEqual(list.map((x) => [x.title, x.from, x.to]), [['Activity', 5, 35], ['Algebra', 495, 585], ['Databases', 600, 690], ['Call', 1435, 1440]]);
  assert.equal(list[2].detail, 'Lab, 204');
});

test('hours and lengths of time in words', () => {
  assert.equal(hourOf(885), '14:45');
  assert.equal(spell(95), '1 h 35 min');
  assert.equal(spell(120), '2 h');
  assert.equal(spell(0), '0 min');
});
