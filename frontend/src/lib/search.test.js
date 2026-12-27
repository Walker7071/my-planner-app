import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fit, search } from './search.js';

const TODAY = '2027-01-04';
const task = (id, title, day, status = 'TODO') => ({ id, title, status, dueDate: day && `${day}T00:00:00` });
const lists = (more) => ({ tasks: [], exams: [], courses: [], plans: [], workouts: [], activities: [], habits: [], days: [], pages: [], ...more });
const titles = (text, all) => search(text, lists(all), TODAY).map((r) => r.title);

test('the start of a name counts more than its middle, accents do not count', () => {
  assert.deepEqual([fit('Data model', ['data']), fit('Hand in the data', ['data']), fit('Metadata', ['data']), fit('Exam', ['data'], 'on databases'), fit('Exam', ['data'])], [3, 2, 1, 1, 0]);
  assert.equal(fit('Zażółć gęślą', ['zazolc', 'gesla']), 3);
});

test('what lies ahead comes first, then the latest of the past', () => {
  const tasks = [task(1, 'Report A', '2026-12-01', 'DONE'), task(2, 'Report B', '2027-02-01'), task(3, 'Report C', '2027-01-05'), task(4, 'Report D', '2026-12-20', 'DONE'), task(5, 'Report E', '2027-01-01', 'DONE')];
  assert.deepEqual(titles('report', { tasks }), ['Report C', 'Report B', 'Report E', 'Report D']);
});

test('all kinds are searched, also by what they contain', () => {
  const all = {
    courses: [{ id: 1, name: 'Databases', lecturer: 'Dr Nowak' }], plans: [{ id: 1, name: 'Push', items: [{ exercise: 'Bench press' }] }],
    days: [{ date: '2026-12-30', note: 'Met Nowak at the gym' }, { date: '2026-12-31', note: null }], pages: [{ label: 'Weight', words: 'body' }],
  };
  assert.deepEqual(titles('nowak', all), ['Databases', 'Met Nowak at the gym'].reverse());
  assert.deepEqual(titles('bench', all), ['Push']);
  assert.deepEqual(titles('body', all), ['Weight']);
  assert.deepEqual(titles('n', all), []); // one letter fits too much
});
