/** Lower case and without accents, so that "zielinska" also finds "Zielińska". */
export const plain = (text) => String(text ?? '').normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/g, 'l').replace(/Ł/g, 'L').toLowerCase();

const PER_KIND = 4;

/** How well a name fits the words: 3 begins with them, 2 has them at the start of words, 1 anywhere (also in `more`), 0 not at all. */
export function fit(name, words, more = '') {
  const [title, all] = [plain(name), plain(`${name} ${more}`)];
  if (!words.length || !words.every((w) => all.includes(w))) return 0;
  if (title.startsWith(words.join(' '))) return 3;
  return words.every((w) => ` ${title}`.includes(` ${w}`)) ? 2 : 1;
}

/**
 * Everything the app holds that fits the words, the best first, at most four of a kind. Of equal ones that which lies ahead comes
 * before the past: { kind, item, title, day }. `today` is a day.
 */
export function search(text, { tasks, exams, courses, plans, workouts, activities, habits, days, pages }, today) {
  const words = plain(text).split(/\s+/).filter(Boolean);
  if (!words.length || words.join('').length < 2) return [];
  const found = [];
  const add = (kind, list, read) => {
    const hits = list.map((item) => {
      const { title, more, day = null, old = false } = read(item);
      return { kind, item, title, day, old: old || (day !== null && day < today), score: fit(title, words, more) };
    }).filter((h) => h.score > 0);
    found.push(...hits.sort(better).slice(0, PER_KIND));
  };
  const better = (a, b) => b.score - a.score || a.old - b.old || (a.old ? -1 : 1) * (a.day ?? '9').localeCompare(b.day ?? '9');
  add('page', pages, (p) => ({ title: p.label, more: p.words }));
  add('task', tasks, (t) => ({ title: t.title, more: t.description, day: t.dueDate?.slice(0, 10), old: t.status === 'DONE' }));
  add('exam', exams, (e) => ({ title: e.title, more: `${e.room ?? ''} ${e.notes ?? ''}`, day: e.startsAt.slice(0, 10) }));
  add('course', courses, (c) => ({ title: c.name, more: c.lecturer, old: c.archived }));
  add('plan', plans, (p) => ({ title: p.name, more: p.items.map((i) => i.exercise).join(' ') }));
  add('workout', workouts, (w) => ({ title: w.name, more: `${w.notes ?? ''} ${[...new Set(w.sets.map((s) => s.exercise))].join(' ')}`, day: w.date }));
  add('activity', activities, (a) => ({ title: a.name || 'Activity', more: a.notes, day: a.startTime.slice(0, 10) }));
  add('habit', habits, (h) => ({ title: h.name }));
  add('note', days.filter((d) => d.note), (d) => ({ title: d.note, day: d.date }));
  return found.sort(better).slice(0, 8);
}
