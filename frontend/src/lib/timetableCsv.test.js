import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classesOn } from './study.js';
import { courseFrom, decode, readTimetable } from './timetableCsv.js';

const HEAD = '"poziom_studiow";"forma_studiow";"kod_przedmiotu";"nazwa_przedmiotu";"rodzaj_zajec";"numer_grupy";"prowadzacy";"data";"poczatek";"koniec";"budynek";"nr_sali"';
const row = (name, kind, who, date, from, to, building, room) => ['II Stopnia', 'Stacjonarne', 'X-1', name, kind, '1', who, date, from, to, building, room].map((c) => `"${c}"`).join(';');
const FILE = [HEAD,
  row('Databases', 'ćwiczenia projektowe', 'mgr Nowak', '2026-10-08', '12:00', '13:30', 'A1', '205'),
  row('Databases', 'wykład', 'prof. Kowalska', '2026-10-06', '9:00', '10:30', 'A1', '101'),
  row('Databases', 'wykład', 'prof. Kowalska', '2026-10-06', '9:00', '10:30', 'A1', '101'),
  row('Graphics; ""advanced""', 'wykład', 'dr Lis', '2026-10-09', '16:00', '18:15', 'A2', 'on-line'),
  row('English', 'lektorat', '', '01.10.2026', '14:00', '15:30', 'A3', '2.04'),
  row('Broken', 'wykład', 'dr X', '2026-02-30', '9:00', '10:30', 'A1', '1'),
].join('\r\n');

test('every class of the university file lands on its own date', () => {
  const { subjects, skipped } = readTimetable(FILE);
  assert.equal(skipped, 1);
  assert.deepEqual(subjects.map((s) => [s.name, s.lecturer, s.classes.length]), [['Databases', 'mgr Nowak, prof. Kowalska', 2], ['Graphics; "advanced"', 'dr Lis', 1], ['English', null, 1]]);
  assert.deepEqual(subjects[0].classes[0], { weekday: 2, date: '2026-10-06', startsAt: '09:00', endsAt: '10:30', kind: 'LECTURE', room: 'A1 101', weeks: 'ONCE' });
  assert.deepEqual(subjects.flatMap((s) => s.classes).map((c) => [c.kind, c.room]), [['LECTURE', 'A1 101'], ['PROJECT', 'A1 205'], ['LECTURE', 'Online'], ['LANGUAGE', 'A3 2.04']]);

  const courses = subjects.map((s, i) => ({ ...s, id: i }));
  assert.deepEqual(classesOn('2026-10-06', courses, { semesterStart: '2026-11-01' }).map((c) => c.course.name), ['Databases']);
  assert.deepEqual(classesOn('2026-10-13', courses), []); // a week later there is nothing
});

test('other files are refused, older encodings are read', () => {
  assert.equal(readTimetable('name,day\nMath,Monday'), null);
  assert.equal(readTimetable(''), null);
  assert.equal(decode(new Uint8Array([0x77, 0x79, 0x6b, 0xb3, 0x61, 0x64])), 'wykład');
  assert.equal(readTimetable(`\uFEFF${FILE.replaceAll(';', ',').replaceAll('""', '')}`).subjects.length, 3);
});

test('importing again replaces the classes and keeps grades and absences', () => {
  const [subject] = readTimetable(FILE).subjects;
  const mine = { id: 7, name: 'databases', lecturer: 'old', ects: 5, absences: 2, archived: false, grades: [{ title: 'Test', grade: 4, weight: 1 }], classes: [{ weekday: 1, weeks: 'ALL' }] };
  assert.deepEqual(courseFrom(subject, [mine]), { ...mine, lecturer: 'mgr Nowak, prof. Kowalska', classes: subject.classes });
  assert.equal(courseFrom(subject, [{ ...mine, archived: true }]).id, undefined);
});
