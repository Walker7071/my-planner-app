import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { ActivityForm, TaskForm } from '../components/forms';
import Schedule from '../components/Schedule';
import SessionLine from '../components/SessionLine';
import TimeOffForm from '../components/TimeOffForm';
import { ExamForm } from '../components/studyForms';
import TaskRow from '../components/TaskRow';
import { Button, Empty, IconButton, Modal, PageHead, Panel, RowActions, Segmented, Tile } from '../components/ui';
import { useList, useSettings } from '../lib/api';
import { addDays, addMonths, daysBetween, formatDay, today, weekDays, weekStart } from '../lib/dates';
import { fmt } from '../lib/format';
import { ACTIVITY_ICONS, MODULES, activityTone } from '../lib/modules';
import { discardLabel } from '../lib/schedule';
import { CLASS_KINDS, classesOn } from '../lib/study';
import { TIME_OFF } from '../lib/catalog';
import { byUrgency, dayOfTask } from '../lib/tasks';
import { planWeek, timeOffOn } from '../lib/training';
import { useDiscard } from '../lib/useDiscard';
import { useSize } from '../lib/useSize';
import { useSwipe } from '../lib/useSwipe';
import { useTrainingLists } from '../lib/useTraining';

const VIEWS = [{ id: 'week', label: 'Week' }, { id: 'month', label: 'Month' }];
const firstOf = (day) => `${day.slice(0, 8)}01`;

export default function CalendarPage() {
  const [params] = useSearchParams();
  const [day, setDay] = useState(() => (/^\d{4}-\d\d-\d\d$/.test(params.get('day')) ? params.get('day') : today()));
  const [month, setMonth] = useState(() => firstOf(day));
  const [view, setView] = useState(() => localStorage.getItem('calendarView') ?? 'week');
  const week = useMemo(() => weekDays(day), [day]);
  const show = (d) => { setDay(d); setMonth(firstOf(d)); };
  const change = (next) => {
    localStorage.setItem('calendarView', next);
    // The week to show lies in the month that was open.
    show(day.slice(0, 7) === month.slice(0, 7) ? day : month);
    setView(next);
  };
  const [form, setForm] = useState(null);
  const discard = useDiscard();
  const take = (kind, item, title) => discard({ kind, item, title, day });
  const [tasks, workouts, activities, exams] = [useList('tasks'), useList('workouts'), useList('activities'), useList('exams')];
  const training = useTrainingLists();
  const first = weekStart(month);
  const weeks = Math.ceil((daysBetween(first, addMonths(month, 1))) / 7);

  const events = useMemo(() => {
    const map = new Map();
    const put = (d, event) => { if (d) map.set(d, [...(map.get(d) ?? []), event]); };
    Array.from({ length: weeks * 7 }, (_, i) => addDays(first, i)).forEach((d) => {
      const off = timeOffOn(d, training.timeOff);
      if (off) put(d, { key: `o${off.id}`, icon: MODULES.off.icon, tone: 'yellow', text: TIME_OFF.find((k) => k.id === off.kind).label, kind: 'off', item: off });
    });
    exams.forEach((e) => put(e.startsAt.slice(0, 10), { key: `e${e.id}`, icon: MODULES.study.icon, tone: 'purple', text: e.title, kind: 'exam', item: e }));
    // Training that was done shows as what was done, under the name it has in the plan.
    const plan = Array.from({ length: weeks }, (_, i) => planWeek(addDays(first, i * 7), training)).flat();
    const nameOf = new Map(plan.filter((e) => e.record).map((e) => [e.record.activity, e.title]));
    plan.filter((e) => !e.record).forEach((e) => put(e.day, { key: `s${e.key}`, icon: ACTIVITY_ICONS[e.type], tone: activityTone(e.type), text: e.title, planned: e }));
    [...tasks].sort(byUrgency).forEach((x) => put(dayOfTask(x), { key: `t${x.id}`, icon: MODULES.plan.icon, tone: 'blue', task: true, text: x.title, done: x.status === 'DONE' }));
    workouts.forEach((w) => put(w.date, { key: `w${w.id}`, icon: MODULES.gym.icon, tone: 'orange', text: w.name, kind: 'workout', item: w }));
    activities.forEach((a) => put(a.startTime.slice(0, 10), {
      key: `a${a.id}`, icon: ACTIVITY_ICONS[a.type], tone: activityTone(a.type), kind: 'activity', item: a,
      text: a.distanceM ? [nameOf.get(a), `${fmt(a.distanceM / 1000, 1)} km`].filter(Boolean).join(' ') : nameOf.get(a) ?? (a.name || 'Activity'),
    }));
    return map;
  }, [tasks, workouts, activities, exams, training, first, weeks]);

  const move = (n) => (view === 'week' ? show(addDays(day, n * 7)) : setMonth(addMonths(month, n)));
  const swipe = useSwipe(move);
  const title = view === 'week' ? `${formatDay(week[0])} – ${formatDay(week[6], { day: 'numeric', month: 'short', year: 'numeric' })}` : formatDay(month, { month: 'long', year: 'numeric' });
  const classes = classesOn(day, useList('courses'), useSettings());
  const dayTasks = tasks.filter((x) => dayOfTask(x) === day).sort(byUrgency);
  const other = (events.get(day) ?? []).filter((e) => !e.task && !e.planned);
  const planned = (events.get(day) ?? []).filter((e) => e.planned);
  // As many entries as fit into a day; the month is as tall as the window.
  const [ref, { width, height, rem }] = useSize();
  const room = width < 40 * rem ? 3 : Math.max(2, Math.floor(((height / rem - 1.6) / weeks - 2.55) / 1.56));

  return (
    <div className="page fit" {...swipe}>
      <PageHead title={title}>
        <Segmented label="View" value={view} onChange={change} options={VIEWS} />
        <Button onClick={() => show(today())}>Today</Button>
        <IconButton icon={ChevronLeft} label={`Previous ${view}`} onClick={() => move(-1)} />
        <IconButton icon={ChevronRight} label={`Next ${view}`} onClick={() => move(1)} />
      </PageHead>
      <div className="calendar grow">
        {view === 'week' && <section className="panel week-plan" aria-label="Week"><Schedule days={week} selected={day} onPick={setDay} /></section>}
        <div ref={ref} className="month panel" hidden={view !== 'month'} style={{ '--weeks': weeks }}>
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
          {!classes.length && !dayTasks.length && !other.length && !planned.length && <Empty>Nothing planned.</Empty>}
          <ul className="rows">
            {classes.map((c) => (
              <li key={c.key} className="line" data-tone="purple"><span className="hour">{c.startsAt.slice(0, 5)}</span>
                <span><b>{c.course.name}</b><small>{[CLASS_KINDS.find((k) => k.id === c.kind)?.label, c.room, `until ${c.endsAt.slice(0, 5)}`].filter(Boolean).join(', ')}</small></span>
                <RowActions name={c.course.name} deleteLabel="Cancel this class" onDelete={() => take('class', c, c.course.name)} /></li>
            ))}
            {planned.map((e) => <SessionLine key={e.key} entry={e.planned} exercises onSkip={() => take('session', e.planned, e.text)} />)}
            {dayTasks.map((x) => <TaskRow key={x.id} task={x} showDay={false} onEdit={(task) => setForm({ task })} deleteLabel={discardLabel({ kind: 'task', item: x })} onDelete={() => take('task', x, x.title)} />)}
            {other.map((e) => (
              <li key={e.key} className="line"><Tile icon={e.icon} tone={e.tone} /><span>{e.text}</span>
                <RowActions name={e.text} onEdit={e.kind === 'workout' ? undefined : () => setForm({ [e.kind]: e.item })} onDelete={() => take(e.kind, e.item, e.text)} /></li>
            ))}
          </ul>
          <Button onClick={() => setForm({ task: null })}><Plus />Add task</Button>
        </Panel>
      </div>
      {form && (
        <Modal title={form.off ? 'Time off' : form.activity ? 'Activity' : form.exam ? form.exam.title : 'Task'} onClose={() => setForm(null)}>
          {form.off ? <TimeOffForm off={form.off} onDone={() => setForm(null)} /> : form.activity ? <ActivityForm activity={form.activity} onDone={() => setForm(null)} /> : form.exam ? <ExamForm exam={form.exam} onDone={() => setForm(null)} /> : <TaskForm task={form.task ?? undefined} date={day} onDone={() => setForm(null)} />}
        </Modal>
      )}
    </div>
  );
}

const Entry = ({ event }) => <span data-tone={event.tone} className={`event${event.done ? ' done' : ''}${event.planned ? ` plan ${event.planned.state}` : ''}`}><event.icon aria-hidden="true" /><span>{event.text}</span></span>;
