import { clock, fmt } from './format.js';
import { CLASS_KINDS, EXAM_KINDS, classesOn, minutesOf } from './study.js';

const HOUR = 60;
const label = (list, id) => list.find((x) => x.id === id)?.label;
const at = (dateTime) => {
  const minutes = minutesOf(dateTime.slice(11, 16));
  return minutes || null; // midnight means "no particular hour"
};

/** Everything on a day that has an hour, by start: { from, to } are minutes after midnight. */
export function agenda(day, { courses = [], exams = [], tasks = [], activities = [], settings } = {}) {
  const entries = [];
  const add = (module, title, detail, from, length, key) => {
    if (from !== null) entries.push({ key, module, title, detail, from, to: Math.min(24 * HOUR, from + length) });
  };
  classesOn(day, courses, settings).forEach((c) => {
    const from = minutesOf(c.startsAt);
    add('study', c.course.name, [label(CLASS_KINDS, c.kind), c.room].filter(Boolean).join(', '), from, minutesOf(c.endsAt) - from, `c${c.key}`);
  });
  exams.filter((e) => e.startsAt.startsWith(day)).forEach((e) =>
    add('study', e.title, [label(EXAM_KINDS, e.kind), e.room].filter(Boolean).join(', '), at(e.startsAt), 1.5 * HOUR, `e${e.id}`));
  tasks.filter((t) => t.dueDate?.startsWith(day) && t.status !== 'DONE').forEach((t) =>
    add('plan', t.title, 'Task', at(t.dueDate), 10, `t${t.id}`));
  activities.filter((a) => a.startTime.startsWith(day)).forEach((a) =>
    add(a.type === 'STRENGTH' ? 'gym' : 'run', a.name || 'Activity', a.distanceM ? `${fmt(a.distanceM / 1000, 1)} km` : clock(a.durationS),
      minutesOf(a.startTime.slice(11, 16)), Math.max(10, a.durationS / 60), `a${a.id}`));
  return entries.sort((a, b) => a.from - b.from || a.to - b.to);
}

/** 885 -> "14:45" */
export const hourOf = (minutes) => `${String(Math.floor(minutes / HOUR)).padStart(2, '0')}:${String(Math.floor(minutes % HOUR)).padStart(2, '0')}`;

/** 95 -> "1 h 35 min" */
export const spell = (minutes) => {
  const h = Math.floor(minutes / HOUR);
  const m = Math.round(minutes % HOUR);
  return [h && `${h} h`, (m || !h) && `${m} min`].filter(Boolean).join(' ');
};
