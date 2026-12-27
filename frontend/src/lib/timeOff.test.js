import assert from 'node:assert/strict';
import { test } from 'node:test';
import { weekDays } from './dates.js';
import { discarded, rescheduled, scheduleOf } from './schedule.js';
import { aroundTimeOff } from './timeOff.js';
import { asPlanned, broughtBack, nextSession, planWeek, skippedIn } from './training.js';

const session = (id, weekday, title, more) => ({ id, weekday, type: 'RUN', title, startsOn: '2026-12-28', moves: [], ...more });
const sessions = [session(1, 1, 'Mon'), session(2, 2, 'Tue', { startsAt: '18:00:00' }), session(3, 3, 'Wed', { part: 'EVENING' }), session(5, 5, 'Fri')];
const off = { id: 9, kind: 'HOLIDAY', startsOn: '2027-01-05', endsOn: '2027-01-06' }; // Tuesday and Wednesday
const lists = (more) => ({ sessions, workouts: [], activities: [], timeOff: [off], courses: [], exams: [], tasks: [], settings: {}, ...more });
const titles = (list) => list.map((e) => e.title);

test('training in a time off is neither missed nor ahead', () => {
  assert.deepEqual(titles(planWeek('2027-01-05', lists(), '2027-01-10')), ['Mon', 'Fri']);
  assert.deepEqual(skippedIn('2027-01-05', sessions, [off]).map((e) => [e.title, e.off.kind]), [['Tue', 'HOLIDAY'], ['Wed', 'HOLIDAY']]);
  assert.equal(nextSession(null, lists(), '2027-01-05').title, 'Fri');
  const long = { ...off, endsOn: '2027-02-07' };
  assert.equal(nextSession(null, lists({ timeOff: [long] }), '2027-01-05').day, '2027-02-08');
  assert.deepEqual(scheduleOf('2027-01-05', { timeOff: [off] }).map((e) => [e.title, e.from]), [['Holiday', null]]);
});

test('one session can be brought back, moved around and skipped again', () => {
  const [, wed] = skippedIn('2027-01-05', sessions, [off]);
  const back = broughtBack(wed, sessions).after;
  assert.deepEqual(back.moves, [{ date: '2027-01-06', toDate: '2027-01-06', skipped: false }]);
  const at = (s, day) => scheduleOf(day, { training: planWeek(day, lists({ sessions: [s] }), '2027-01-04') })[0];
  const entry = at(back, '2027-01-06');
  assert.deepEqual([entry.title, entry.when, entry.item.moved], ['Wed', 'Evening', undefined]); // still "evening", as planned

  const earlier = rescheduled(entry, { day: '2027-01-05', from: 600 }, [back], [off]).after;
  assert.deepEqual([at(earlier, '2027-01-05').from, earlier.moves[0].skipped], [600, false]);
  const again = discarded(at(earlier, '2027-01-05'), { sessions: [earlier], courses: [] }).after;
  assert.equal(at(again, '2027-01-06'), undefined);
  assert.deepEqual(broughtBack(skippedIn('2027-01-05', [again], [off])[0], [again]).after.moves, [{ date: '2027-01-06', toDate: '2027-01-06', skipped: false }]);
  // Without a time off, bringing back simply returns to the plan.
  assert.deepEqual(broughtBack(skippedIn('2027-01-05', [again], [])[0], [again]).after.moves, asPlanned({ id: 3, date: '2027-01-06' }, [again]).after.moves);
});

test('what fits goes to free days of the same week, the rest is skipped', () => {
  const course = { id: 1, name: 'Databases', classes: [{ weekday: 4, startsAt: '17:00:00', endsAt: '18:30:00', kind: 'LAB', weeks: 'ALL' }], cancelled: [] };
  const plan = (move, today = '2027-01-04', more) => aroundTimeOff(off, lists({ timeOff: [], courses: [course], ...more }), move, today);
  assert.deepEqual([titles(plan(false).skipped), plan(false).changes], [['Tue', 'Wed'], []]);

  const { moved, skipped, changes } = plan(true);
  assert.deepEqual(moved.map((m) => [m.entry.title, m.day, m.from]), [['Tue', '2027-01-07', 1140], ['Wed', '2027-01-09', 1080]]); // Thursday after the lab, Saturday
  assert.deepEqual(skipped, []);
  assert.deepEqual(titles(planWeek('2027-01-04', lists({ sessions: sessions.map((s) => changes.find((c) => c.id === s.id) ?? s) }), '2027-01-04')), ['Mon', 'Tue', 'Fri', 'Wed']);

  assert.deepEqual(plan(true, '2027-01-10').moved.length, 0); // nothing goes into the past
  const busy = weekDays('2027-01-04').slice(3).map((d, i) => session(20 + i, i + 4, d));
  assert.deepEqual(titles(plan(true, '2027-01-04', { sessions: [...sessions, ...busy] }).skipped), ['Tue', 'Wed']);
});
