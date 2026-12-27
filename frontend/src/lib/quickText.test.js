import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readCommand, readLine, sayDay } from './quickText.js';

const MONDAY = '2026-12-28';
const NINE = 9 * 60;
const read = (text) => { const { title, date, time } = readLine(text, MONDAY, NINE); return [title, date, time]; };

test('days in words, numbers and names', () => {
  assert.deepEqual(read('Buy groceries tomorrow 17:00'), ['Buy groceries', '2026-12-29', '17:00']);
  assert.deepEqual(read('Call the bank on Friday at 9'), ['Call the bank', '2027-01-01', '09:00']);
  assert.deepEqual(read('monday: laundry'), ['laundry', '2027-01-04', null]);
  assert.deepEqual(read('Dentist next wed 4pm'), ['Dentist', '2027-01-06', '16:00']);
  assert.deepEqual(read('Pay rent 10 Jan'), ['Pay rent', '2027-01-10', null]);
  assert.deepEqual(read('Pay rent January 10th, 2028'), ['Pay rent', '2028-01-10', null]);
  assert.deepEqual(read('Report 30.12'), ['Report', '2026-12-30', null]);
  assert.deepEqual(read('Report 02.01.2027 8:30 am'), ['Report', '2027-01-02', '08:30']);
  assert.deepEqual(read('Trip in 2 weeks'), ['Trip', '2027-01-11', null]);
  assert.deepEqual(read('Movie tonight'), ['Movie', MONDAY, '20:00']);
});

test('an hour alone is today, or tomorrow once it is past', () => {
  assert.deepEqual(read('Lunch 12:30'), ['Lunch', MONDAY, '12:30']);
  assert.deepEqual(read('Run 7:00'), ['Run', '2026-12-29', '07:00']);
});

test('words and numbers that mean something else stay in the title', () => {
  for (const title of ['Buy sun cream', 'Weekly review', 'Chapter 5 and 6', 'Lift 82.5 kg', 'May the force be with you', 'Read 1984', 'Version 2.75', 'Report 31.02', 'Meet at 25', 'Mark 4.5', 'Order #12', 'Wait for Anna', 'Yes!']) assert.deepEqual(read(title), [title, null, null]);
});

test('length, rhythm, category and importance', () => {
  const all = (text) => { const { title, durationMin, repeat, category, priority } = readLine(text, MONDAY, NINE); return [title, durationMin, repeat, category, priority]; };
  assert.deepEqual(all('Study 16:00-17:30 #uni !'), ['Study', 90, null, 'University', 'HIGH']);
  assert.deepEqual(all('Read for 20 min every day'), ['Read', 20, 'DAILY', null, null]);
  assert.deepEqual(all('Study for 1.5 h'), ['Study', 90, null, null, null]);
  assert.deepEqual(all('Study for 1h 15min'), ['Study', 75, null, null, null]);
  assert.deepEqual(all('Water the plants weekly'), ['Water the plants', null, 'WEEKLY', null, null]);
  assert.equal(readLine('Bins every monday', MONDAY, NINE).date, MONDAY);
  assert.equal(readLine('Bins every tuesday', MONDAY, NINE).repeat, 'WEEKLY');
});

test('a line can also be a weight, an exam or a day to open', () => {
  const kinds = (text) => readCommand(text, MONDAY, NINE).map((c) => [c.kind, c.title ?? c.weight ?? c.date]);
  assert.deepEqual(kinds('81,4 kg'), [['weight', 81.4]]);
  assert.deepEqual(kinds('weight 81.4'), [['weight', 81.4]]);
  assert.deepEqual(kinds('exam Databases 9 Jan 9:00'), [['exam', 'Databases'], ['task', 'exam Databases']]);
  assert.deepEqual(kinds('Test the API tomorrow'), [['task', 'Test the API'], ['exam', 'the API']]);
  assert.deepEqual(kinds('Test the API'), [['task', 'Test the API']]);
  assert.deepEqual(kinds('9 jan'), [['day', '2027-01-09']]);
  assert.deepEqual(kinds('  '), []);
});

test('days are said the way people say them', () => {
  assert.deepEqual([MONDAY, '2026-12-29', '2027-01-02', '2027-01-04', '2027-12-30'].map((d) => sayDay(d, MONDAY).replace(',', '')), ['Today', 'Tomorrow', 'Saturday', 'Mon 4 Jan', 'Thu 30 Dec 2027']);
});
