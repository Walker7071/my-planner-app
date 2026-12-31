import assert from 'node:assert/strict';
import { test } from 'node:test';
import { goalText, isHold, lastSets, nextHold, nextWeight, repRange, stepOf, timeRange, likely } from './progress.js';

const sets = (...list) => list.map(([weight, reps]) => ({ weight, reps }));
const plan = { sets: 3, reps: '6-8' };

test('rep ranges are read, everything else is left alone', () => {
  assert.deepEqual(['6-8', ' 8 – 10 ', '12', 'max', '20-30 s per side', '', null].map(repRange), [[6, 8], [8, 10], [12, 12], null, null, null, null]);
});

test('the weight goes up only when every planned set reached the top', () => {
  assert.equal(nextWeight(sets([60, 8], [60, 8], [60, 9]), plan, {}).weight, 62.5);
  assert.equal(nextWeight(sets([60, 8], [60, 8], [60, 7]), plan, {}).weight, 60);
  assert.equal(nextWeight(sets([60, 8], [60, 8]), plan, {}).weight, 60); // one set was not done
  assert.equal(nextWeight(sets([60, 8], [60, 8], [55, 8]), plan, {}).weight, 60); // one set was lighter
  assert.deepEqual([nextWeight(sets([10, 8], [10, 8], [10, 8]), plan, {})].map((n) => [n.weight, n.change]), [[11, 1]]);
});

test('the weight goes up to what the gym has', () => {
  const next = (weight, settings) => nextWeight(sets([weight, 10], [weight, 10]), { exercise: 'Lunges', sets: 2, reps: '8-10' }, settings).weight;
  assert.equal(next(12.5, {}), 13.5);
  assert.equal(next(12.5, { 'lift.Lunges': 'side hands' }), 15); // a pair of dumbbells
  assert.equal(next(8, { 'lift.Lunges': 'hands' }), 9);
  assert.equal(next(25, { 'step.Lunges': '5' }), 30);
  assert.equal(next(12, { 'lift.Lunges': 'hands', 'step.Lunges': '2' }), 14);
  assert.equal(stepOf('Lunges', 25, { 'step.Lunges': '' }), 2.5);
  assert.match(nextWeight(sets([20, 8], [20, 8], [20, 8]), { ...plan, exercise: 'Fly' }, { 'step.Fly': '1.25' }).why, /so 1\.25 kg more/);
});

test('it goes down when even the best set was too heavy', () => {
  assert.equal(nextWeight(sets([60, 5], [60, 4], [60, 4]), plan, {}).weight, 57.5);
  assert.equal(nextWeight(sets([60, 6], [60, 5], [60, 4]), plan, {}).weight, 60);
  assert.equal(nextWeight(sets([1, 3]), plan, {}).weight, 1); // never down to nothing
});

test('no advice without a range or a last time, and only reps for the own body', () => {
  assert.equal(nextWeight(undefined, plan, {}), null);
  assert.equal(nextWeight(sets([0, 0]), plan, {}), null);
  assert.equal(nextWeight(sets([0, 40]), { sets: 1, reps: 'max' }, {}), null);
  assert.deepEqual([nextWeight(sets([0, 6], [0, 6], [0, 6]), plan, {})].map((n) => [n.weight, n.why]), [[0, 'Aim for 8 reps in every set.']]);
});

test('the last time is the newest workout with the exercise before the day', () => {
  const workout = (id, date, weight) => ({ id, date, sets: [{ exercise: 'Squat', weight, reps: 5 }] });
  const all = [workout(3, '2026-12-20', 90), workout(1, '2026-12-01', 80), workout(2, '2026-12-10', 85)];
  assert.equal(lastSets(all, '2026-12-31').get('Squat')[0].weight, 90);
  assert.equal(lastSets(all, '2026-12-31', 3).get('Squat')[0].weight, 85);
  assert.equal(lastSets(all, '2026-12-05').get('Squat')[0].weight, 80);
  assert.equal(lastSets(all, '2026-12-31').get('Bench press'), undefined);
});

test('times are read, also in minutes and on each side', () => {
  assert.deepEqual(['20-30 s per side', '45s', '1 min', '1-2 minutes', '8-10', '3 sets', 'max', null].map(timeRange), [[20, 30], [45, 45], [60, 60], [60, 120], null, null, null, null]);
  assert.deepEqual([goalText('20-30 s per side', true), goalText('1 min', true), goalText('45', true), goalText('6-8', false)], ['20-30', '60', '45', '6-8']);
});

test('an exercise is held when its plan, its name or the last time say so', () => {
  assert.deepEqual([isHold('Something new', '30 s'), isHold('Plank', undefined), isHold('Plank', '45-60'), isHold('Copenhagen plank', '8-10'), isHold('Squat', '5')], [true, true, true, false, false]);
  assert.equal(isHold('Something new', undefined, [{ seconds: 40 }]), true);
  assert.equal(isHold('Something new', 'max', [{ reps: 40 }]), false);
});

test('a hold is told how long, from seconds and from what was written down as reps', () => {
  const held = (...list) => list.map((seconds) => ({ weight: 0, reps: 0, seconds }));
  const goal = { sets: 2, reps: '20-30 s' };
  assert.equal(nextHold(held(30, 25), goal).why, 'Aim for 30 s in every set.');
  assert.match(nextHold(held(30, 31), goal).why, /^Every set reached 30 s/);
  assert.match(nextHold([{ weight: 0, reps: 30 }, { weight: 0, reps: 30 }], goal).why, /^Every set/);
  assert.equal(nextHold(held(30), { sets: 1, reps: 'max' }), null);
  assert.equal(nextHold(undefined, goal), null);
});

test('one press writes down what a set most likely came to', () => {
  const last = { weight: 80, reps: 7 };
  assert.equal(likely({ target: '6-8', weight: 80 }, last), 7);
  assert.equal(likely({ target: '6-8', weight: 82.5 }, last), 6, 'more weight: the lower end');
  assert.equal(likely({ target: '6-8', weight: 80 }, { weight: 80, reps: 12 }), 8, 'never outside the plan');
  assert.equal(likely({ target: '5', weight: 100 }, undefined), 5);
  assert.equal(likely({ target: 'max', weight: 0 }, { weight: 0, reps: 9 }), 9);
  assert.equal(likely({ target: undefined, weight: 0 }, undefined), null);
  assert.equal(likely({ target: '30-45 s', weight: 0 }, { weight: 0, reps: 0, seconds: 40 }, true), 40);
  assert.equal(likely({ target: '30-45 s', weight: 0 }, undefined, true), 30);
});
