import { useMemo } from 'react';
import { useList, useSettings } from '../lib/api';
import { formatDay, today, weekDays } from '../lib/dates';
import { fmt, sum } from '../lib/format';
import { MODULES } from '../lib/modules';
import { Tile } from './ui';
import { EXAM_KINDS, classesOn } from '../lib/study';
import { dayOfTask } from '../lib/tasks';

/**
 * The whole week on one sheet: a row for each part of life, a column for each day. A cell fills up as it nears its goal
 * and shines when the goal is met. Choosing a column shows that day. `short` replaces `text` on a phone.
 */
export default function WeekSheet({ day, onPick }) {
  const days = weekDays(day);
  const [tasks, workouts, activities, habits, body] = [useList('tasks'), useList('workouts'), useList('activities'), useList('habits'), useList('body')];
  const [courses, exams] = [useList('courses'), useList('exams')];
  const goals = useSettings();

  const rows = useMemo(() => {
    const on = (list, d, get = (x) => x.date) => list.filter((x) => get(x) === d);
    const all = [
      { id: 'plan', cell: (d) => {
        const list = on(tasks, d, dayOfTask);
        const done = list.filter((x) => x.status === 'DONE').length;
        return list.length ? { text: `${done}/${list.length}`, share: done / list.length } : null;
      } },
      { id: 'study', cell: (d) => {
        const exam = on(exams, d, (e) => e.startsAt.slice(0, 10))[0];
        if (exam) {
          const kind = EXAM_KINDS.find((k) => k.id === exam.kind)?.label;
          return { text: kind, short: kind.slice(0, 4), mark: true };
        }
        const classes = classesOn(d, courses, goals);
        if (!classes.length) return null;
        const [from, to] = [classes[0].startsAt.slice(0, 5), classes.reduce((end, c) => (c.endsAt > end ? c.endsAt : end), '').slice(0, 5)];
        return { text: `${from}–${to}`, short: from };
      } },
      { id: 'gym', cell: (d) => {
        const sets = sum(on(workouts, d), (w) => w.sets.length);
        if (sets) return { text: `${sets} ${sets === 1 ? 'set' : 'sets'}`, short: `${sets}`, share: sets / 15 };
        const recorded = activities.filter((a) => a.type === 'STRENGTH' && a.startTime.startsWith(d));
        return recorded.length ? { text: `${Math.round(sum(recorded, (a) => a.durationS) / 60)} min`, share: 1 } : null;
      } },
      { id: 'run', cell: (d) => {
        const km = sum(activities.filter((a) => a.type === 'RUN' && a.startTime.startsWith(d)), (a) => a.distanceM) / 1000;
        return km ? { text: `${fmt(km, 1)} km`, short: fmt(km, 1), share: km / (goals.weekKmGoal ? goals.weekKmGoal / 3 : 10) } : null;
      } },
      { id: 'mind', cell: (d) => {
        const done = habits.filter((h) => h.days.includes(d)).length;
        return done ? { text: `${done}/${habits.length}`, share: done / habits.length } : null;
      } },
      { id: 'body', cell: (d) => {
        const weight = on(body, d)[0]?.weight;
        return weight ? { text: `${fmt(weight, 1)} kg`, short: fmt(weight, 1) } : null;
      } },
    ];
    // A row that could only stay empty is left out.
    const used = { study: courses.length + exams.length, body: body.length };
    return all.filter((r) => used[r.id] !== 0).map((r) => ({ ...r, ...MODULES[r.id] }));
  }, [tasks, workouts, activities, habits, body, courses, exams, goals]);

  return (
    <div className="week panel" role="group" aria-label="Week" style={{ '--rows': rows.length }}>
      <div className="week-labels" aria-hidden="true">
        <span />
        {rows.map(({ id, label, icon, tone }) => <span key={id}><Tile icon={icon} tone={tone} /><em>{label}</em></span>)}
      </div>
      {days.map((d) => {
        const cells = rows.map((r) => ({ ...r, value: r.cell(d) }));
        const summary = cells.filter((c) => c.value).map((c) => `${c.label} ${c.value.text}`).join(', ');
        return (
          <button key={d} type="button" className={`week-day${d === today() ? ' today' : ''}`} aria-pressed={d === day} onClick={() => onPick(d)}
            aria-label={`${formatDay(d, { weekday: 'long', day: 'numeric', month: 'long' })}${summary ? `: ${summary}` : ''}`}>
            <span className="week-date"><b>{d.slice(8)}</b><small>{formatDay(d, { weekday: 'short' })}</small></span>
            {cells.map(({ id, tone, value }) => (
              <span key={id} data-tone={tone} className={`week-cell${value ? ' has' : ''}${value?.mark || value?.share >= 1 ? ' full' : ''}`}>
                {value?.share < 1 && <i style={{ width: `${value.share * 100}%` }} />}
                {value && <><span className="long">{value.text}</span><span className="short">{value.short ?? value.text}</span></>}
              </span>
            ))}
          </button>
        );
      })}
    </div>
  );
}
