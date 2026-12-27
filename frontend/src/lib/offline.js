import { nextDue } from './repeat.js';

// What the phone does by itself while the computer is out of reach. Nothing here touches the network or the storage.

/** Larger than every id of the computer, so that a new item counts as the newest one until it gets its own. */
export const temporaryId = (last = 0) => Math.max(1e15 + Date.now(), last + 1);

/** Replaces the temporary ids in a text by the ones the computer has given since. */
export const withIds = (text, ids) => text.replace(/\b1\d{15}\b/g, (id) => ids[id] ?? id);

const pad = (n) => String(n).padStart(2, '0');
const localTime = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };

/** The server does the same in TaskController; the next task of a repeating one comes from there. */
function finished(task, old, at) {
  if (task.status !== 'DONE') return { ...task, completedAt: null };
  return old?.status === 'DONE' ? { ...task, completedAt: old.completedAt } : { ...task, completedAt: localTime(at), repeat: 'NONE' };
}

/** What stays as it was, whatever the form has sent. */
const KEPT = { habits: ['days'], activities: ['stravaId'] };

/** The lists after a change, as the server would answer; the given ones are left alone. */
export function applyChange(lists, { method, path, body, temp, at }) {
  const [list, key, part, day] = path.split('/');
  const now = (items) => ({ ...lists, [list]: items });
  const old = lists[list] ?? (list === 'settings' ? {} : []);
  if (list === 'settings') return now(Object.fromEntries(Object.entries({ ...old, ...body }).filter(([, value]) => value?.trim())));
  if (list === 'days') {
    const log = { mood: null, note: null, ...old.find((d) => d.date === key), date: key };
    if (body.mood !== undefined) log.mood = body.mood || null;
    if (body.note !== undefined) log.note = body.note.trim() ? body.note : null;
    return now([...old.filter((d) => d.date !== key), log]);
  }
  const id = key === undefined ? temp : Number(key);
  const before = old.find((x) => x.id === id);
  const put = (item) => now(before ? old.map((x) => (x === before ? item : x)) : [...old, item]);
  if (part === 'days') return before ? put({ ...before, days: method === 'DELETE' ? before.days.filter((d) => d !== day) : [...new Set([...before.days, day])].sort() }) : lists;
  if (part === 'skip') return before ? put({ ...before, dueDate: nextDue(before), repeatFrom: null }) : lists;
  if (method === 'DELETE') {
    const left = now(old.filter((x) => x.id !== id));
    return list === 'courses' ? { ...left, exams: lists.exams.filter((e) => e.courseId !== id) } : left;
  }
  let item = { ...body, id };
  if (list === 'tasks') item = finished(item, before, at);
  if (list === 'habits') item.days = [];
  if (before) KEPT[list]?.forEach((name) => { item[name] = before[name]; });
  if (list === 'body') return now([...old.filter((x) => x.id !== id && x.date !== item.date), item]);
  const next = put(item);
  // The week refers to a gym plan by its name.
  if (list === 'workout-plans' && before && before.name !== item.name) {
    next['training-sessions'] = lists['training-sessions'].map((s) => (s.type === 'STRENGTH' && s.title === before.name ? { ...s, title: item.name } : s));
  }
  return next;
}
