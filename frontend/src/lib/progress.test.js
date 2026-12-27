import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lastSets, nextWeight, repRange } from './progress.js';

const sets = (...list) => list.map(([weight, reps]) => ({ weight, reps }));
const plan = { sets: 3, reps: '6-8' };

test('rep ranges are read, everything else is left alone', () => {
  assert.deepEqual(['6-8', ' 8 – 10 ', '12', 'max', '20-30 s per side', '', null].map(repRange), [[6, 8], [8, 10], [12, 12], null, null, null, null]);
});

test('the weight goes up only when every planned set reached the top', () => {
  assert.equal(nextWeight(sets([60, 8], [60, 8], [60, 9]), plan).weight, 62.5);
  assert.equal(nextWeight(sets([60, 8], [60, 8], [60, 7]), plan).weight, 60);
  assert.equal(nextWeight(sets([60, 8], [60, 8]), plan).weight, 60); // one set was not done
  assert.equal(nextWeight(sets([60, 8], [60, 8], [55, 8]), plan).weight, 60); // one set was lighter
  assert.deepEqual([nextWeight(sets([10, 8], [10, 8], [10, 8]), plan)].map((n) => [n.weight, n.change]), [[11, 1]]);
});

test('it goes down when even the best set was too heavy', () => {
  assert.equal(nextWeight(sets([60, 5], [60, 4], [60, 4]), plan).weight, 57.5);
  assert.equal(nextWeight(sets([60, 6], [60, 5], [60, 4]), plan).weight, 60);
  assert.equal(nextWeight(sets([1, 3]), plan).weight, 1); // never down to nothing
});

test('no advice without a range or a last time, and only reps for the own body', () => {
  assert.equal(nextWeight(undefined, plan), null);
  assert.equal(nextWeight(sets([0, 0]), plan), null);
  assert.equal(nextWeight(sets([0, 40]), { sets: 1, reps: 'max' }), null);
  assert.deepEqual([nextWeight(sets([0, 6], [0, 6], [0, 6]), plan)].map((n) => [n.weight, n.why]), [[0, 'Aim for 8 reps in every set.']]);
});

test('the last time is the newest workout with the exercise before the day', () => {
  const workout = (id, date, weight) => ({ id, date, sets: [{ exercise: 'Squat', weight, reps: 5 }] });
  const all = [workout(3, '2026-12-20', 90), workout(1, '2026-12-01', 80), workout(2, '2026-12-10', 85)];
  assert.equal(lastSets(all, '2026-12-31').get('Squat')[0].weight, 90);
  assert.equal(lastSets(all, '2026-12-31', 3).get('Squat')[0].weight, 85);
  assert.equal(lastSets(all, '2026-12-05').get('Squat')[0].weight, 80);
  assert.equal(lastSets(all, '2026-12-31').get('Bench press'), undefined);
});
