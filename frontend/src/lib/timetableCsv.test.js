import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classesOn } from './study.js';
import { courseFrom, decode, readTimetable } from './timetableCsv.js';

const HEAD = '"poziom_studiow";"forma_studiow";"kod_przedmiotu";"nazwa_przedmiotu";"rodzaj_zajec";"numer_grupy";"prowadzacy";"data";"poczatek";"koniec";"budynek";"nr_sali"';
const row = (name, kind, who, date, from, to, building, room) => ['II Stopnia', 'Stacjonarne', 'X-1', name, kind, '1', who, date, from, to, building, room].map((c) => `"${c}"`).join(';');
const FILE = [HEAD,
  row('Data Mining', 'ćwiczenia projektowe', 'mgr Nowak', '2026-10-08', '13:15', '14:45', 'C2', '315'),
  row('Data Mining', 'wykład', 'prof. Kowalska', '2026-10-06', '9:45', '11:15', 'C2', '429'),
  row('Data Mining', 'wykład', 'prof. Kowalska', '2026-10-06', '9:45', '11:15', 'C2', '429'),
  row('Web 3D; ""advanced""', 'wykład', 'dr Lis', '2026-10-09', '17:45', '20:00', 'B1', 'on-line'),
  row('English', 'lektorat', '', '01.10.2026', '11:30', '13:00', 'C7', '2.12'),
  row('Broken', 'wykład', 'dr X', '2026-02-30', '9:45', '11:15', 'C2', '1'),
].join('\r\n');

test('every class of the university file lands on its own date', () => {
  const { subjects, skipped } = readTimetable(FILE);
  assert.equal(skipped, 1);
  assert.deepEqual(subjects.map((s) => [s.name, s.lecturer, s.classes.length]), [['Data Mining', 'mgr Nowak, prof. Kowalska', 2], ['Web 3D; "advanced"', 'dr Lis', 1], ['English', null, 1]]);
  assert.deepEqual(subjects[0].classes[0], { weekday: 2, date: '2026-10-06', startsAt: '09:45', endsAt: '11:15', kind: 'LECTURE', room: 'C2 429', weeks: 'ONCE' });
  assert.deepEqual(subjects.flatMap((s) => s.classes).map((c) => [c.kind, c.room]), [['LECTURE', 'C2 429'], ['PROJECT', 'C2 315'], ['LECTURE', 'Online'], ['LANGUAGE', 'C7 2.12']]);

  const courses = subjects.map((s, i) => ({ ...s, id: i }));
  assert.deepEqual(classesOn('2026-10-06', courses, { semesterStart: '2026-11-01' }).map((c) => c.course.name), ['Data Mining']);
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
  const mine = { id: 7, name: 'data mining', lecturer: 'old', ects: 5, absences: 2, archived: false, grades: [{ title: 'Test', grade: 4, weight: 1 }], classes: [{ weekday: 1, weeks: 'ALL' }] };
  assert.deepEqual(courseFrom(subject, [mine]), { ...mine, lecturer: 'mgr Nowak, prof. Kowalska', classes: subject.classes });
  assert.equal(courseFrom(subject, [{ ...mine, archived: true }]).id, undefined);
});
