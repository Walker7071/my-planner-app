import test from 'node:test';
import assert from 'node:assert/strict';
import { RANKS, badges, earnings, inOrder, levelOf, news, progressOf, rankOf, rows, seenOf, standing, trainingWeeks, xpFor } from './level.js';
import { addDays } from './dates.js';

const TODAY = '2026-12-30'; // a Wednesday
const none = { workouts: [], activities: [], tasks: [], habits: [], focus: [], body: [], sessions: [], timeOff: [], settings: {} };
const run = (day, km, minutes = km * 6, type = 'RUN') => ({ type, name: 'Run', startTime: `${day}T08:00:00`, distanceM: km && km * 1000, durationS: minutes * 60 });
const workout = (date, weight = 100, reps = 10, exercise = 'Squat') => ({ date, name: 'Legs', sets: [{ exercise, weight, reps }] });
const task = (time) => ({ title: 'Task', status: 'DONE', completedAt: time });
const daysFrom = (day, n) => Array.from({ length: n }, (_, i) => addDays(day, i));
const total = (lists) => progressOf({ ...none, ...lists }, TODAY).xp;
const badge = (lists, id) => badges({ ...none, ...lists }, earnings({ ...none, ...lists }, TODAY), TODAY).find((b) => b.id === id);

test('a level takes 100 points more than the one before', () => {
  assert.deepEqual([1, 2, 3, 4].map(xpFor), [0, 100, 300, 600]);
  for (let level = 1; level <= 120; level++) {
    assert.equal(levelOf(xpFor(level)), level);
    assert.equal(levelOf(xpFor(level + 1) - 1), level);
  }
  assert.deepEqual(standing(350), { xp: 350, level: 3, into: 50, size: 300 });
  assert.deepEqual([1, 4, 5, 49, 50, 80].map((l) => rankOf(l).name), ['Couch Escapee', 'Couch Escapee', 'Warming Up', 'Titan', 'Legend', 'Legend']);
  assert.equal(new Set(RANKS.map((r) => r.tone)).size, RANKS.length);
});

test('points come from what was done, with a limit on small things', () => {
  assert.equal(total({ activities: [run('2026-12-27', 14.4), run('2026-12-20', 5, 60, 'WALK'), run('2026-12-21', null, 45, 'OTHER')] }), 144 + 20 + 45);
  assert.equal(total({ workouts: [workout('2026-12-28')], activities: [run('2026-12-28', 0, 60, 'STRENGTH')] }), 100); // written down here and recorded by the watch
  assert.equal(total({ activities: [run('2026-12-28', 0, 60, 'STRENGTH')] }), 100);
  assert.equal(total({ workouts: [{ ...workout('2026-12-28'), sets: [] }] }), 0);
  assert.equal(total({ tasks: Array.from({ length: 9 }, () => task('2026-12-28T10:00:00')).concat(task('2026-12-29T10:00:00'), { title: 'Open', status: 'TODO', completedAt: null }) }), 6 * 15);
  assert.equal(total({ habits: Array.from({ length: 8 }, () => ({ name: 'Read', days: ['2026-12-29', '2026-12-31'] })) }), 50); // tomorrow does not count yet
  assert.equal(total({ focus: [{ finishedAt: '2026-12-29T10:00:00', minutes: 53 }] }), 10);
  assert.equal(total({ body: [{ date: '2026-12-29', weight: 80 }, { date: '2026-12-28', weight: null }] }), 5);
});

test('the parts and the weeks add up to the whole', () => {
  const p = progressOf({ ...none, workouts: [workout('2026-12-28')], activities: [run('2026-12-27', 10)], habits: [{ name: 'Read', days: [TODAY] }] }, TODAY);
  assert.equal(p.xp, 210);
  assert.equal(p.parts.reduce((t, x) => t + x.xp, 0), 210);
  assert.equal(p.weeks.length, 12);
  assert.deepEqual([p.weeks.at(-1).gym, p.weeks.at(-1).run, p.weeks.at(-1).mind, p.weeks.at(-2).run], [100, 0, 10, 100]);
  assert.deepEqual(p.today.map((e) => [e.title, e.xp]), [['Read', 10]]);
  assert.equal(p.nextRank.name, 'Warming Up');
});

test('an illness does not break a row of days, a forgotten day does', () => {
  const ill = [{ startsOn: '2026-12-05', endsOn: '2026-12-08' }];
  const days = [...daysFrom('2026-12-01', 4), ...daysFrom('2026-12-09', 3)];
  assert.equal(rows(days, ill).at(-1).n, 7);
  assert.equal(rows(days).at(-1).n, 3);
  assert.equal(rows([...days, '2026-12-06'], ill).at(-1).n, 8); // done in spite of it
  assert.equal(rows(daysFrom('2026-12-10', 2), ill).at(-1).n, 2);
  assert.deepEqual(rows([]), []);

  const weeks = ['2026-11-30', '2026-12-09', '2026-12-28'];
  assert.deepEqual(trainingWeeks(weeks).map((e) => e.n), [1, 2, 1]);
  assert.deepEqual(trainingWeeks(weeks, [{ startsOn: '2026-12-14', endsOn: '2026-12-27' }]).map((e) => e.n), [1, 2, 3]);
});

test('badges tell on which day they were earned, or how far they are', () => {
  const activities = [run('2026-10-01', 12), run('2026-11-07', 23), ...daysFrom('2026-11-10', 5).map((d) => run(d, 13))];
  assert.equal(badge({ activities }, 'far2').day, '2026-10-01');
  assert.equal(badge({ activities }, 'far3').day, '2026-11-07');
  assert.deepEqual([badge({ activities }, 'far4').day, Math.round(badge({ activities }, 'far4').share * 100)], [null, 55]);
  assert.equal(badge({ activities }, 'km1').day, '2026-11-14'); // 12 + 23 + 5 × 13
  assert.equal(badge({ activities: [run('2026-10-01', 4.99)] }, 'far1').day, '2026-10-01'); // GPS is not that exact
  assert.equal(badge({ activities: [run('2026-10-01', 10, 58)] }, 'five1').day, '2026-10-01');
  assert.equal(badge({ activities: [run('2026-10-01', 10, 58)] }, 'five2').share, 0.2);
  assert.equal(badge({ activities: [run('2026-10-01', 10, 58)] }, 'five3').share, 0);
  assert.deepEqual([badge({}, 'five1').value, badge({}, 'five1').share], [null, 0]);

  const workouts = [workout('2026-12-01'), workout('2026-12-08'), workout('2026-12-15', 105)];
  assert.deepEqual([badge({ workouts }, 'pr1').day, badge({ workouts }, 'pr1').value], ['2026-12-15', 1]);
  assert.equal(badge({ workouts, settings: { 'lift.Squat': 'side' } }, 'tons1').value, 6.1);
  assert.equal(badge({ tasks: Array.from({ length: 12 }, () => task('2026-12-28T10:00:00')) }, 'tasks1').day, '2026-12-28'); // the limit is for points only
});

test('a perfect week has all of its training', () => {
  const session = (id, weekday, type, title) => ({ id, weekday, type, title, startsOn: '2026-12-14', endsOn: null, moves: [] });
  const sessions = [session(1, 1, 'STRENGTH', 'Legs'), session(2, 6, 'RUN', 'Long run')];
  const lists = { sessions, workouts: [workout('2026-12-15'), workout('2026-12-21'), workout('2026-12-28')], activities: [run('2026-12-20', 10), run('2026-12-27', 5)] };
  assert.deepEqual([badge(lists, 'full1').day, badge(lists, 'full1').value], ['2026-12-20', 2]);
  assert.equal(badge({ ...lists, sessions: [sessions[0]] }, 'full1').value, 0);
});

test('all five things in one week make an all-rounder', () => {
  const lists = { workouts: [workout('2026-12-21')], activities: [run('2026-12-22', 5)], tasks: [task('2026-12-23T10:00:00')], habits: [{ name: 'Read', days: ['2026-12-24'] }], focus: [{ finishedAt: '2026-12-28T10:00:00', minutes: 50 }] };
  assert.deepEqual([badge(lists, 'all1').day, badge(lists, 'all1').value], [null, 4]);
  assert.equal(badge({ ...lists, focus: [{ finishedAt: '2026-12-27T10:00:00', minutes: 50 }] }, 'all1').day, '2026-12-27');
});

test('earned badges come first, then the nearest ones', () => {
  const list = [{ id: 'a', tier: 1, day: null, share: 0.2 }, { id: 'b', tier: 1, day: '2026-12-01', share: 1 }, { id: 'c', tier: 2, day: null, share: 0.9 }, { id: 'd', tier: 1, day: '2026-12-05', share: 1 }];
  assert.deepEqual(inOrder(list).map((b) => b.id), ['d', 'b', 'c', 'a']);
});

test('only what is new is celebrated, and the first look at it is not', () => {
  const slow = [run('2026-12-20', 9, 65)];
  const before = progressOf({ ...none, activities: slow }, TODAY);
  const after = progressOf({ ...none, activities: [...slow, run('2026-12-29', 11, 80)] }, TODAY);
  assert.equal(news(before, {}), null);
  assert.deepEqual(seenOf(before), { 'level.seen': '1', 'level.badges': 'far1' });
  assert.equal(news(before, seenOf(before)), null);
  const { level, badges: fresh } = news(after, seenOf(before));
  assert.deepEqual([level, fresh.map((b) => b.name)], [2, ['Double Digits']]);
  assert.equal(news(after, seenOf(after)), null);
  assert.equal(news(before, seenOf(after)), null); // the longer run was deleted
  assert.deepEqual(seenOf(before, seenOf(after)), seenOf(after));
  assert.equal(seenOf(progressOf(none, TODAY))['level.badges'], 'none');
  // It has to fit into a setting.
  const all = after.badges.map((b) => ({ ...b, day: TODAY }));
  assert.ok(seenOf({ level: 120, badges: all })['level.badges'].length < 200);
});
