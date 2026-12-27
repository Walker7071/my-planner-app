import { addDays, daysBetween, toDate, weekStart, weekdayOf } from './dates.js';

export const GRADES = [5, 4.5, 4, 3.5, 3, 2];
export const CLASS_KINDS = [
  { id: 'LECTURE', label: 'Lecture' }, { id: 'EXERCISE', label: 'Exercises' }, { id: 'LAB', label: 'Lab' },
  { id: 'PROJECT', label: 'Project' }, { id: 'LANGUAGE', label: 'Language' }, { id: 'SEMINAR', label: 'Seminar' }, { id: 'OTHER', label: 'Other' },
];
export const EXAM_KINDS = [{ id: 'EXAM', label: 'Exam' }, { id: 'TEST', label: 'Test' }, { id: 'PROJECT', label: 'Project' }];
export const WEEK_KINDS = [{ id: 'ALL', label: 'Every week' }, { id: 'ODD', label: 'Odd' }, { id: 'EVEN', label: 'Even' }, { id: 'ONCE', label: 'One date' }];

/** The word that goes with a number of days. */
export const dayWord = (n) => (n === 1 ? 'day' : 'days');

const DAY = 86_400_000;

/** Week of the semester, counted from 1. Without a semester start: week of the year (ISO). */
export function weekNumber(day, semesterStart) {
  const monday = weekStart(day);
  if (semesterStart) return Math.floor(daysBetween(weekStart(semesterStart), monday) / 7) + 1;
  const thursday = new Date(toDate(monday).getTime() + 3 * DAY);
  return Math.ceil(((thursday - new Date(thursday.getFullYear(), 0, 1, 12)) / DAY + 1) / 7);
}

const sameHour = (a, b) => a.startsAt.slice(0, 5) === b.startsAt.slice(0, 5);

/** Classes on a given day, by hour, with the subject attached. Cancelled ones are left out. Outside the semester there are only those with a date of their own. */
export function classesOn(day, courses, { semesterStart, semesterEnd } = {}) {
  const inSemester = !(semesterStart && day < semesterStart) && !(semesterEnd && day > semesterEnd);
  const weekday = weekdayOf(day);
  const parity = Math.abs(weekNumber(day, semesterStart) % 2) === 1 ? 'ODD' : 'EVEN';
  return courses
    .filter((c) => !c.archived)
    .flatMap((c) => c.classes.map((slot, i) => ({ ...slot, key: `${c.id}-${i}`, course: c })).filter((s) => !c.cancelled?.some((x) => x.date === day && sameHour(x, s))))
    .filter((s) => (s.weeks === 'ONCE' ? s.date === day : inSemester && s.weekday === weekday && (s.weeks === 'ALL' || s.weeks === parity)))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/** The nearest day after the given one with any classes, looking half a year ahead. */
export function nextClassDay(day, courses, settings) {
  for (let i = 1; i <= 183; i++) if (classesOn(addDays(day, i), courses, settings).length) return addDays(day, i);
  return null;
}

const weighted = (rows, value, weight) => {
  const total = rows.reduce((sum, r) => sum + weight(r), 0);
  return total ? rows.reduce((sum, r) => sum + value(r) * weight(r), 0) / total : null;
};

/** Mean of partial grades, each with its own weight. */
export const courseAverage = (course) => weighted(course.grades, (g) => g.grade, (g) => g.weight);

/** Mean of final grades weighted by ECTS points; subjects without a final grade do not count yet. */
export const ectsAverage = (courses) => weighted(courses.filter((c) => c.finalGrade && c.ects), (c) => c.finalGrade, (c) => c.ects);

export const minutesOf = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** Puts overlapping things side by side: each gets a column and the number of columns in its cluster. They come in order of `from`. */
export function sideBySide(slots) {
  const placed = [];
  let cluster = [];
  let clusterEnd = 0;
  const close = () => {
    const columns = Math.max(0, ...cluster.map((s) => s.column + 1));
    cluster.forEach((s) => placed.push({ ...s, columns }));
    cluster = [];
  };
  for (const slot of slots) {
    if (slot.from >= clusterEnd) close();
    const taken = new Set(cluster.filter((s) => s.to > slot.from).map((s) => s.column));
    let column = 0;
    while (taken.has(column)) column++;
    cluster.push({ ...slot, column });
    clusterEnd = Math.max(cluster.length === 1 ? 0 : clusterEnd, slot.to);
  }
  close();
  return placed;
}

/** Classes of one day, laid out side by side where they overlap. */
export const layoutDay = (classes) => sideBySide(classes.map((c) => ({ ...c, from: minutesOf(c.startsAt), to: minutesOf(c.endsAt) })));
