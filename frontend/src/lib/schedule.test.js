import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agenda, discardLabel, discarded, hourOf, layered, rescheduled, scheduleOf, spell } from './schedule.js';
import { classesOn } from './study.js';
import { asPlanned, planWeek, skippedIn } from './training.js';

test('agenda puts everything with an hour in order', () => {
  const day = '2026-12-21'; // a Monday
  const list = agenda(day, {
    courses: [{ id: 1, name: 'Databases', classes: [{ weekday: 1, startsAt: '10:00:00', endsAt: '11:30:00', kind: 'LAB', room: '204', weeks: 'ALL' }] }],
    exams: [{ id: 1, title: 'Algebra', kind: 'TEST', startsAt: `${day}T08:15:00` }, { id: 2, title: 'No hour', kind: 'EXAM', startsAt: `${day}T00:00:00` }],
    tasks: [{ id: 1, title: 'Call', status: 'TODO', dueDate: `${day}T23:55:00` }, { id: 2, title: 'Done', status: 'DONE', dueDate: `${day}T09:00:00` }],
    training: [{ key: 1, day, type: 'STRENGTH', title: 'Push', startsAt: '18:00:00', state: 'today' }, { key: 2, day, type: 'RUN', title: 'Easy run', state: 'today' }, { key: 3, day, type: 'RUN', title: 'Already run', startsAt: '06:00:00', state: 'done' }],
    activities: [{ id: 1, type: 'RUN', startTime: `${day}T00:05:00`, durationS: 1800, distanceM: 5000 }],
  });
  assert.deepEqual(list.map((x) => [x.title, x.from, x.to]), [['Activity', 5, 35], ['Algebra', 495, 585], ['Databases', 600, 690], ['Push', 1080, 1155], ['Call', 1435, 1440]]);
  assert.equal(list[2].detail, 'Lab, 204');
});

test('hours and lengths of time in words', () => {
  assert.equal(hourOf(885), '14:45');
  assert.equal(spell(95), '1 h 35 min');
  assert.equal(spell(120), '2 h');
  assert.equal(spell(0), '0 min');
});

const session = { id: 5, weekday: 3, type: 'RUN', title: 'Intervals', part: 'EVENING', startsAt: null, durationMin: null, startsOn: '2026-12-28', endsOn: null, moves: [] };
const entryOf = (sessions, day, today = '2026-12-28') => {
  const training = planWeek(day, { sessions, workouts: [], activities: [] }, today);
  return scheduleOf(training[0].day, { training })[0];
};

test('a day holds things with an hour, without one and only roughly planned', () => {
  const day = '2026-12-30';
  const training = planWeek(day, { sessions: [session, { ...session, id: 6, type: 'STRENGTH', title: 'Push', part: null }], workouts: [], activities: [] }, day);
  const list = scheduleOf(day, { training, tasks: [{ id: 1, title: 'Report', status: 'DONE', dueDate: `${day}T09:00:00`, durationMin: 90 }, { id: 2, title: 'Shoes', status: 'TODO', dueDate: `${day}T00:00:00` }] });
  assert.deepEqual(list.map((e) => [e.title, e.from, e.to, Boolean(e.movable)]).sort(), [['Intervals', 1080, 1140, true], ['Push', null, null, true], ['Report', 540, 630, false], ['Shoes', null, null, true]]);
  assert.equal(list.find((e) => e.title === 'Intervals').when, 'Evening');
  assert.deepEqual(agenda(day, { training }), []); // "evening" is not a set hour
});

test('a session moves in one week only and can go back to the plan', () => {
  const entry = entryOf([session], '2026-12-30');
  const { list, before, after } = rescheduled(entry, { day: '2026-12-31', from: 1110 }, [session]);
  assert.equal(list, 'training-sessions');
  assert.equal(before, session);
  assert.deepEqual(after.moves, [{ date: '2026-12-30', toDate: '2026-12-31', startsAt: '18:30:00', durationMin: null }]);
  const moved = entryOf([after], '2026-12-30');
  assert.deepEqual([moved.day, moved.from, moved.approx], ['2026-12-31', 1110, false]);
  assert.equal(planWeek('2027-01-06', { sessions: [after], workouts: [], activities: [] }, '2026-12-28')[0].day, '2027-01-06');

  const fixed = { ...session, part: null, startsAt: '18:00:00' };
  const once = rescheduled(entryOf([fixed], '2026-12-30'), { day: '2026-12-30', from: 1200, length: 45 }, [fixed]).after;
  assert.equal(once.moves[0].durationMin, 45);
  assert.deepEqual(rescheduled(entryOf([once], '2026-12-30'), { day: '2026-12-30', from: 1080, length: 60 }, [once]).after.moves, []);
  assert.equal(rescheduled(entry, { day: entry.day, from: entry.from }, [session]), null);
});

test('a moved task keeps its length and, if it repeats, the date it repeats from', () => {
  const task = { id: 1, title: 'Review', status: 'TODO', repeat: 'WEEKLY', dueDate: '2026-12-28T10:00:00', durationMin: null };
  const [entry] = scheduleOf('2026-12-28', { tasks: [task] });
  const { after } = rescheduled(entry, { day: '2026-12-29', from: null });
  assert.deepEqual([after.dueDate, after.durationMin, after.repeatFrom], ['2026-12-29T00:00:00', null, '2026-12-28T10:00:00']);
  const [again] = scheduleOf('2026-12-29', { tasks: [after] });
  assert.equal(rescheduled(again, { day: '2026-12-30', from: 600, length: 120 }).after.repeatFrom, '2026-12-28T10:00:00');
  const once = scheduleOf('2026-12-28', { tasks: [{ ...task, repeat: 'NONE' }] })[0];
  assert.equal(rescheduled(once, { day: '2026-12-28', from: 600, length: 120 }).after.durationMin, 120);
});

test('a session is left out of one week, moved before or not, and can come back', () => {
  const moved = rescheduled(entryOf([session], '2026-12-30'), { day: '2026-12-31', from: 1110 }, [session]).after;
  for (const before of [session, moved]) {
    const { after } = discarded(entryOf([before], '2026-12-30'), { sessions: [before], courses: [] });
    assert.deepEqual(after.moves, [{ date: '2026-12-30', toDate: '2026-12-30', skipped: true }]);
    const lists = { sessions: [after], workouts: [], activities: [] };
    assert.deepEqual(planWeek('2026-12-30', lists, '2027-01-02'), []); // neither planned nor missed
    assert.equal(planWeek('2027-01-06', lists, '2027-01-02').length, 1);
    const [skipped] = skippedIn('2026-12-30', [after]);
    assert.deepEqual([skipped.day, skipped.state], ['2026-12-30', 'skipped']);
    assert.deepEqual(asPlanned(skipped, [after]).after.moves, []);
  }
});

test('one class is cancelled, the same subject at another hour or in another week is not', () => {
  const slot = (startsAt, endsAt) => ({ weekday: 1, startsAt, endsAt, kind: 'LAB', weeks: 'ALL' });
  const course = { id: 1, name: 'Databases', classes: [slot('08:15:00', '09:45:00'), slot('10:00:00', '11:30:00')], cancelled: [] };
  const [entry] = scheduleOf('2026-12-28', { courses: [course] });
  assert.equal(discardLabel(entry), 'Cancel this class');
  const { list, after } = discarded(entry, { sessions: [], courses: [course] });
  assert.equal(list, 'courses');
  assert.deepEqual(classesOn('2026-12-28', [after]).map((c) => c.startsAt), ['10:00:00']);
  assert.equal(classesOn('2027-01-04', [after]).length, 2);
});

test('everything else is deleted, and a repeating task only skips one time', () => {
  const [entry] = scheduleOf('2026-12-28', { tasks: [{ id: 1, title: 'Review', status: 'TODO', repeat: 'DAILY', dueDate: '2026-12-28T10:00:00' }] });
  assert.equal(discarded(entry, { sessions: [], courses: [] }), null);
  assert.equal(discardLabel(entry), 'Skip this one');
  assert.equal(discardLabel({ kind: 'task', item: { repeat: 'NONE' } }), 'Delete');
});

test('things that begin together share the width, a later one lies over the earlier below its name', () => {
  const at = (from, to) => ({ from: from * 60, to: to * 60 });
  const show = (slots) => layered(slots).map((s) => [s.from / 60, s.level, Number(s.left.toFixed(2)), Number(s.width.toFixed(2)), s.clear]);
  assert.deepEqual(show([at(8, 9), at(9, 10)]), [[8, 0, 0, 1, 60], [9, 0, 0, 1, 60]]);
  assert.deepEqual(show([at(8, 10), at(8.25, 10)]), [[8, 0, 0, 0.5, 120], [8.25, 0, 0.5, 0.5, 105]]);
  assert.deepEqual(show([at(8, 11), at(8.5, 10)]), [[8, 0, 0, 1, 30], [8.5, 1, 0.14, 0.86, 90]]);
  // The third begins an hour after the first and right after the second, so it shares the width with the second.
  assert.deepEqual(show([at(8, 12), at(9, 11), at(9.25, 10)]), [[8, 0, 0, 1, 60], [9, 1, 0.14, 0.43, 120], [9.25, 1, 0.57, 0.43, 45]]);
  // What is over gives its place back.
  assert.deepEqual(show([at(8, 9), at(8.25, 11), at(9, 10)]), [[8, 0, 0, 0.5, 60], [8.25, 0, 0.5, 0.5, 45], [9, 1, 0.14, 0.86, 60]]);
});
