import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Angry, Frown, Heart, Laugh, Meh, Plus, Smile } from 'lucide-react';
import { Chart } from '../components/charts';
import DaySky from '../components/DaySky';
import { TaskForm } from '../components/forms';
import HabitTicks from '../components/HabitTicks';
import Rings from '../components/Rings';
import TaskRow from '../components/TaskRow';
import { Empty, IconButton, Modal, Panel, Tile } from '../components/ui';
import WeekSheet from '../components/WeekSheet';
import WeightLog from '../components/WeightLog';
import { api, useAction, useList, useSave, useSettings, useWeights } from '../lib/api';
import { MOODS } from '../lib/catalog';
import { addDays, daysBetween, formatDay, timeOf, today, weekDays } from '../lib/dates';
import { groupSets, volume, weightChange, weightTrend } from '../lib/fitness';
import { clock, fmt, signed, sum } from '../lib/format';
import { ACTIVITY_ICONS, MODULES, activityTone, toneIn } from '../lib/modules';
import { CLASS_KINDS, EXAM_KINDS, classesOn, dayWord } from '../lib/study';
import { byUrgency, dayOfTask, isLate } from '../lib/tasks';

export default function TodayPage() {
  const [params, setParams] = useSearchParams();
  const day = /^\d{4}-\d\d-\d\d$/.test(params.get('day')) ? params.get('day') : today();
  const show = (d) => setParams(d === today() ? {} : { day: d }, { replace: true });

  return (
    <div className="page fit">
      <div className="hero"><DaySky day={day} onPick={show} /><DayRings day={day} /></div>
      <WeekSheet day={day} onPick={show} />
      <div className="day-panels grow">
        <DayTasks day={day} />
        <div className="stack"><DayStudy day={day} /><DayTraining day={day} /></div>
        <div className="stack"><DayHabits day={day} /><DayNote key={day} day={day} /></div>
        <DayWeight day={day} />
      </div>
    </div>
  );
}

/** How far the day and the week have come. A goal that is not set in the settings has no ring. */
function DayRings({ day }) {
  const goals = useSettings();
  const tasks = useList('tasks').filter((x) => dayOfTask(x) === day);
  const habits = useList('habits');
  const workouts = useList('workouts');
  const activities = useList('activities');
  const week = weekDays(day);
  const km = sum(activities.filter((a) => a.type === 'RUN' && week.includes(a.startTime.slice(0, 10))), (a) => a.distanceM) / 1000;
  const rings = [
    { key: 'plan', value: tasks.filter((x) => x.status === 'DONE').length, goal: tasks.length, note: 'on this day' },
    { key: 'gym', value: workouts.filter((w) => week.includes(w.date)).length, goal: Number(goals.weekGymGoal) || null, note: 'this week' },
    { key: 'mind', value: habits.filter((h) => h.days.includes(day)).length, goal: habits.length, note: 'on this day' },
    { key: 'run', value: km, goal: Number(goals.weekKmGoal) || null, unit: 'km', note: 'this week' },
  ].filter((r) => r.goal !== null).map((r) => ({ ...r, ...MODULES[r.key], share: r.goal ? r.value / r.goal : 0 }));
  return (
    <section className="panel day-rings" aria-label="Goals">
      <Rings rings={rings} label={rings.map((r) => `${r.label} ${Math.round(r.share * 100)}%`).join(', ')} />
      <ul>
        {rings.map((r) => <li key={r.key} data-tone={r.tone}><span>{r.label} <small>{r.note}</small></span><b>{fmt(r.value, 1)}<small>/{r.goal}{r.unit && ` ${r.unit}`}</small></b></li>)}
      </ul>
    </section>
  );
}

function DayTasks({ day }) {
  const tasks = useList('tasks');
  const save = useSave('tasks');
  const [title, setTitle] = useState('');
  const [editing, setEditing] = useState(null);
  const list = tasks.filter((x) => dayOfTask(x) === day || (day === today() && isLate(x))).sort(byUrgency);
  const add = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    save.mutate({ title: title.trim(), status: 'TODO', category: 'Other', priority: 'MEDIUM', repeat: 'NONE', dueDate: `${day}T00:00:00` }, { onSuccess: () => setTitle('') });
  };
  return (
    <Panel title="Tasks" icon={MODULES.plan.icon} tone="blue" action={<Link to="/tasks">All</Link>}>
      <form className="inline-add" onSubmit={add}>
        <input aria-label="New task for this day" placeholder="New task for this day" maxLength={255} value={title} onChange={(e) => setTitle(e.target.value)} />
        <IconButton icon={Plus} label="Add task" type="submit" disabled={!title.trim()} />
      </form>
      {list.length > 0 && <ul className="rows">{list.map((x) => <TaskRow key={x.id} task={x} onEdit={setEditing} showDay={dayOfTask(x) !== day} />)}</ul>}
      {editing && <Modal title="Task" onClose={() => setEditing(null)}><TaskForm task={editing} onDone={() => setEditing(null)} /></Modal>}
    </Panel>
  );
}

function DayStudy({ day }) {
  const courses = useList('courses');
  const classes = classesOn(day, courses, useSettings());
  const exams = useList('exams').filter((e) => e.startsAt.slice(0, 10) >= day && daysBetween(day, e.startsAt) <= 14).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  if (!classes.length && !exams.length) return null;
  const kind = (list, id) => list.find((k) => k.id === id)?.label;
  return (
    <Panel title="Studies" icon={MODULES.study.icon} tone="purple" action={<Link to="/study">Timetable</Link>}>
      <ul className="rows">
        {classes.map((c) => (
          <li key={c.key} className="line" data-tone={toneIn(courses, c.course)}><span className="hour">{c.startsAt.slice(0, 5)}</span><span><b>{c.course.name}</b><small>{[kind(CLASS_KINDS, c.kind), c.room, `until ${c.endsAt.slice(0, 5)}`].filter(Boolean).join(', ')}</small></span></li>
        ))}
        {exams.map((e) => {
          const days = daysBetween(day, e.startsAt);
          return (
            <li key={`e${e.id}`} className="line exam"><span className="countdown">{days ? <><b>{days}</b><small>{dayWord(days)}</small></> : <small>today</small>}</span>
              <span><b>{e.title}</b><small>{[kind(EXAM_KINDS, e.kind), formatDay(e.startsAt), timeOf(e.startsAt), e.room].filter(Boolean).join(', ')}</small></span></li>
          );
        })}
      </ul>
    </Panel>
  );
}

function DayHabits({ day }) {
  const habits = useList('habits');
  return (
    <Panel title="Habits" icon={MODULES.mind.icon} tone="pink" action={<Link to="/habits">History</Link>}>
      {habits.length ? <HabitTicks day={day} /> : <Empty>Add the habits you want to tick off every day.</Empty>}
    </Panel>
  );
}

const FACES = { 1: [Angry, 'red'], 2: [Frown, 'orange'], 3: [Meh, 'yellow'], 4: [Smile, 'green'], 5: [Laugh, 'cyan'] };

function DayNote({ day }) {
  const log = useList('days').find((d) => d.date === day) ?? {};
  const save = useAction((changes) => api(`days/${day}`, { method: 'PUT', body: changes }), ['days']);
  const [note, setNote] = useState(log.note ?? '');
  return (
    <Panel title="How was your day?" icon={Heart} tone="red">
      <div className="moods" role="group" aria-label="Mood">
        {MOODS.map(({ id, label }) => {
          const [Face, tone] = FACES[id];
          return (
            <button key={id} type="button" data-tone={tone} aria-pressed={log.mood === id} onClick={() => save.mutate({ mood: log.mood === id ? 0 : id, note })}>
              <span className="face"><Face aria-hidden="true" /></span><span>{label}</span>
            </button>
          );
        })}
      </div>
      <textarea rows={2} maxLength={4000} aria-label="Note of the day" placeholder="A few words about the day" value={note}
        onChange={(e) => setNote(e.target.value)} onBlur={() => note !== (log.note ?? '') && save.mutate({ note })} />
    </Panel>
  );
}

function DayTraining({ day }) {
  const workouts = useList('workouts').filter((w) => w.date === day);
  const activities = useList('activities');
  const mine = activities.filter((a) => a.startTime.startsWith(day)).sort((a, b) => a.startTime.localeCompare(b.startTime));
  return (
    <Panel title="Training" icon={MODULES.gym.icon} tone="orange" action={<Link to="/gym?new=1">Start workout</Link>}>
      {!workouts.length && !mine.length && <Empty>No training on this day.</Empty>}
      <ul className="rows">
        {workouts.map((w) => (
          <li key={`w${w.id}`} className="line"><Tile icon={MODULES.gym.icon} tone="orange" /><span><b>{w.name}</b><small>{groupSets(w.sets).map((g) => g.exercise).join(', ')}</small></span>
            <span className="line-end">{fmt(volume(w.sets))} kg<small>{w.sets.length} {w.sets.length === 1 ? 'set' : 'sets'}</small></span></li>
        ))}
        {mine.map((a) => (
            <li key={`a${a.id}`} className="line"><Tile icon={ACTIVITY_ICONS[a.type]} tone={activityTone(a.type)} /><span><b>{a.name || 'Activity'}</b><small>{timeOf(a.startTime)}{a.avgHr ? `, ${a.avgHr} bpm` : ''}</small></span>
              <span className="line-end">{a.distanceM ? `${fmt(a.distanceM / 1000, 1)} km` : clock(a.durationS)}{a.distanceM > 0 && <small>{a.type === 'RUN' ? `${clock(a.durationS / (a.distanceM / 1000))} /km` : clock(a.durationS)}</small>}</span></li>
        ))}
      </ul>
    </Panel>
  );
}

function DayWeight({ day }) {
  const goals = useSettings();
  const trend = weightTrend(useWeights()).filter((r) => r.date <= day);
  const month = weightChange(trend, 30);
  const shown = trend.filter((r) => r.date > addDays(day, -90)).map((r) => ({ day: r.date, label: formatDay(r.date), ...r }));
  return (
    <Chart
      title="Weight" icon={MODULES.body.icon} tone="cyan" kind="line" className="day-weight" action={<Link to="/weight">Statistics</Link>} data={shown}
      top={<><WeightLog day={day} />{month !== null && <p className="muted">{signed(month)} kg in 30 days</p>}</>}
      series={[{ key: 'trend', name: 'Average' }, { key: 'weight', name: 'Measured', dots: true }]}
      goal={goals.weightGoal ? { value: Number(goals.weightGoal), name: 'Goal' } : null} empty="Write down your weight and the curve appears here."
    />
  );
}
