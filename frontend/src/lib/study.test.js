import assert from 'node:assert/strict';
import { test } from 'node:test';
import { daysBetween } from './dates.js';
import { classesOn, courseAverage, ectsAverage, layoutDay, nextClassDay, weekNumber } from './study.js';

const slot = (weekday, startsAt, endsAt, weeks = 'ALL') => ({ weekday, startsAt, endsAt, weeks });

test('weeks are counted from the semester start, or by ISO weeks', () => {
  assert.equal(weekNumber('2026-10-04', '2026-10-01'), 1); // Sunday of the first week
  assert.equal(weekNumber('2026-10-05', '2026-10-01'), 2);
  assert.equal(weekNumber('2026-12-25'), 52);
  assert.equal(weekNumber('2027-01-01'), 53);
  assert.equal(weekNumber('2027-01-04'), 1);
});

test('timetable follows weekday, parity, semester and archive', () => {
  const courses = [
    { id: 1, classes: [slot(1, '10:00:00', '11:30:00', 'ODD'), slot(1, '08:00:00', '09:30:00')] },
    { id: 2, archived: true, classes: [slot(1, '12:00:00', '13:00:00')] },
  ];
  const semester = { semesterStart: '2026-10-05', semesterEnd: '2027-02-10' };
  assert.deepEqual(classesOn('2026-10-05', courses, semester).map((c) => c.key), ['1-1', '1-0']);
  assert.deepEqual(classesOn('2026-10-12', courses, semester).map((c) => c.key), ['1-1']);
  assert.deepEqual(classesOn('2026-10-06', courses, semester), []);
  assert.deepEqual(classesOn('2027-02-15', courses, semester), []);
  assert.equal(nextClassDay('2026-10-05', courses, semester), '2026-10-12');
  assert.equal(nextClassDay('2027-02-10', courses, semester), null);
});

test('averages use weights and ECTS points', () => {
  assert.equal(courseAverage({ grades: [{ grade: 5, weight: 1 }, { grade: 3.5, weight: 2 }] }), 4);
  assert.equal(courseAverage({ grades: [] }), null);
  assert.equal(ectsAverage([{ finalGrade: 5, ects: 6 }, { finalGrade: 3, ects: 2 }, { finalGrade: null, ects: 5 }]), 4.5);
});

test('overlapping classes share the width, others keep it whole', () => {
  const day = layoutDay([slot(1, '08:00', '10:00'), slot(1, '09:00', '11:00'), slot(1, '10:00', '12:00'), slot(1, '12:00', '13:00')]);
  assert.deepEqual(day.map((s) => [s.column, s.columns]), [[0, 2], [1, 2], [0, 2], [0, 1]]);
});

test('days until an exam ignore clock changes', () => assert.equal(daysBetween('2026-03-28', '2026-03-30'), 2));
