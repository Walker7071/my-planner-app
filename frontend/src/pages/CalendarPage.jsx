import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { ActivityForm, TaskForm } from '../components/forms';
import { ExamForm } from '../components/studyForms';
import TaskRow from '../components/TaskRow';
import { Button, Empty, IconButton, Modal, PageHead, Panel, Tile } from '../components/ui';
import { useList } from '../lib/api';
import { addDays, addMonths, formatDay, today, weekDays, weekStart } from '../lib/dates';
import { fmt } from '../lib/format';
import { ACTIVITY_ICONS, MODULES, activityTone } from '../lib/modules';
import { byUrgency, dayOfTask } from '../lib/tasks';
import { useSize } from '../lib/useSize';

export default function CalendarPage() {
  const [month, setMonth] = useState(() => `${today().slice(0, 8)}01`);
  const [day, setDay] = useState(today);
  const [form, setForm] = useState(null);
  const [tasks, workouts, activities, exams] = [useList('tasks'), useList('workouts'), useList('activities'), useList('exams')];

  const events = useMemo(() => {
    const map = new Map();
    const put = (d, event) => { if (d) map.set(d, [...(map.get(d) ?? []), event]); };
    exams.forEach((e) => put(e.startsAt.slice(0, 10), { key: `e${e.id}`, icon: MODULES.study.icon, tone: 'purple', text: e.title, exam: e }));
    [...tasks].sort(byUrgency).forEach((x) => put(dayOfTask(x), { key: `t${x.id}`, icon: MODULES.plan.icon, tone: 'blue', task: true, text: x.title, done: x.status === 'DONE' }));
    workouts.forEach((w) => put(w.date, { key: `w${w.id}`, icon: MODULES.gym.icon, tone: 'orange', text: w.name }));
    activities.forEach((a) => put(a.startTime.slice(0, 10), {
      key: `a${a.id}`, icon: ACTIVITY_ICONS[a.type], tone: activityTone(a.type), activity: a,
      text: a.distanceM ? `${fmt(a.distanceM / 1000, 1)} km` : a.name || 'Activity',
    }));
    return map;
  }, [tasks, workouts, activities, exams]);

  const first = weekStart(month);
  const weeks = Math.ceil((new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate() + (new Date(`${month}T12:00`).getDay() + 6) % 7) / 7);
  const move = (n) => setMonth(addMonths(month, n));
  const dayTasks = tasks.filter((x) => dayOfTask(x) === day).sort(byUrgency);
  const other = (events.get(day) ?? []).filter((e) => !e.task);
  // As many entries as fit into a day; the month is as tall as the window.
  const [ref, { width, height, rem }] = useSize();
  const room = width < 40 * rem ? 3 : Math.max(2, Math.floor(((height / rem - 1.6) / weeks - 2.55) / 1.56));

  return (
    <div className="page fit">
      <PageHead title={formatDay(month, { month: 'long', year: 'numeric' })}>
        <Button onClick={() => { setMonth(`${today().slice(0, 8)}01`); setDay(today()); }}>Today</Button>
        <IconButton icon={ChevronLeft} label="Previous month" onClick={() => move(-1)} />
        <IconButton icon={ChevronRight} label="Next month" onClick={() => move(1)} />
      </PageHead>
      <div className="calendar grow">
        <div ref={ref} className="month panel" style={{ '--weeks': weeks }}>
          {weekDays(first).map((d) => <span key={d} className="month-head">{formatDay(d, { weekday: 'short' })}</span>)}
          {Array.from({ length: weeks * 7 }, (_, i) => addDays(first, i)).map((d) => {
            const list = events.get(d) ?? [];
            return (
              <button key={d} type="button" aria-pressed={d === day} onClick={() => setDay(d)}
                aria-label={`${formatDay(d, { day: 'numeric', month: 'long' })}, entries: ${list.length}`}
                className={`month-day${d.slice(0, 7) !== month.slice(0, 7) ? ' other' : ''}${d === today() ? ' today' : ''}`}>
                <b>{Number(d.slice(8))}</b>
                {list.slice(0, list.length > room ? room - 1 : room).map((e) => <Entry key={e.key} event={e} />)}
                {list.length > room && <span className="event more">+{list.length - room + 1}</span>}
              </button>
            );
          })}
        </div>
        <Panel title={formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })} action={<Link to={`/?day=${day}`}>Full day</Link>}>
          {!dayTasks.length && !other.length && <Empty>Nothing planned.</Empty>}
          <ul className="rows">
            {dayTasks.map((x) => <TaskRow key={x.id} task={x} showDay={false} onEdit={(task) => setForm({ task })} />)}
            {other.map((e) => (
              <li key={e.key} className="line"><Tile icon={e.icon} tone={e.tone} /><span>{e.text}</span>
                {(e.activity || e.exam) && <Button quiet onClick={() => setForm({ activity: e.activity, exam: e.exam })}>Edit</Button>}</li>
            ))}
          </ul>
          <Button onClick={() => setForm({ task: null })}><Plus />Add task</Button>
        </Panel>
      </div>
      {form && (
        <Modal title={form.activity ? 'Activity' : form.exam ? form.exam.title : 'Task'} onClose={() => setForm(null)}>
          {form.activity ? <ActivityForm activity={form.activity} onDone={() => setForm(null)} /> : form.exam ? <ExamForm exam={form.exam} onDone={() => setForm(null)} /> : <TaskForm task={form.task ?? undefined} date={day} onDone={() => setForm(null)} />}
        </Modal>
      )}
    </div>
  );
}

const Entry = ({ event }) => <span data-tone={event.tone} className={event.done ? 'event done' : 'event'}><event.icon aria-hidden="true" /><span>{event.text}</span></span>;
