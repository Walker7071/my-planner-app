import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Angry, CalendarDays, Frown, Heart, Laugh, Meh, Pencil, Plus, Smile } from 'lucide-react';
import { Chart } from '../components/charts';
import DaySky from '../components/DaySky';
import { TaskForm } from '../components/forms';
import HabitTicks from '../components/HabitTicks';
import Rings from '../components/Rings';
import Schedule from '../components/Schedule';
import SessionLine from '../components/SessionLine';
import TaskRow from '../components/TaskRow';
import Understood from '../components/Understood';
import { Empty, IconButton, Modal, Panel, Tile } from '../components/ui';
import WeightLog from '../components/WeightLog';
import { api, useAction, useList, useSave, useSettings, useWeights } from '../lib/api';
import { MOODS, TIME_OFF } from '../lib/catalog';
import { addDays, daysBetween, formatDay, timeOf, today, weekDays } from '../lib/dates';
import { groupSets, weightChange, weightTrend } from '../lib/fitness';
import { clock, fmt, signed, sum } from '../lib/format';
import { ACTIVITY_ICONS, MODULES, activityTone } from '../lib/modules';
import { repeats } from '../lib/repeat';
import { describe, readLine, sayDay, taskFrom } from '../lib/quickText';
import { EXAM_KINDS, dayWord } from '../lib/study';
import { timeOffOn } from '../lib/training';
import { byUrgency, dayOfTask, isLate } from '../lib/tasks';
import { toast } from '../lib/toast';
import { useDiscard } from '../lib/useDiscard';
import { useProgress } from '../lib/useProgress';
import { useSwipe } from '../lib/useSwipe';
import { useVolume, useWeekPlan } from '../lib/useTraining';
import { loadDraft } from '../lib/workoutDraft';

export default function TodayPage() {
  const [params, setParams] = useSearchParams();
  const day = /^\d{4}-\d\d-\d\d$/.test(params.get('day')) ? params.get('day') : today();
  const show = (d) => setParams(d === today() ? {} : { day: d }, { replace: true });
  const swipe = useSwipe((n) => show(addDays(day, n)));

  return (
    <div className="page fit" {...swipe}>
      <div className="hero"><DaySky day={day} onPick={show} /><DayRings day={day} /></div>
      <div className="day-panels grow">
        <DayPlan day={day} />
        <DayTasks day={day} />
        <div className="stack"><DayTraining day={day} /><DayExams day={day} /><DayHabits day={day} /></div>
        <div className="stack last"><DayWeight day={day} /><DayNote key={day} day={day} /></div>
      </div>
    </div>
  );
}

/** How far the day and the week have come. Without a goal in the settings, training is counted against the plan; with neither it has no ring. */
function DayRings({ day }) {
  const goals = useSettings();
  const { level, today: earned } = useProgress();
  const points = sum(earned, (e) => e.xp);
  const tasks = useList('tasks').filter((x) => dayOfTask(x) === day);
  const habits = useList('habits');
  const workouts = useList('workouts');
  const activities = useList('activities');
  const plan = useWeekPlan(day);
  const week = weekDays(day);
  const km = sum(activities.filter((a) => a.type === 'RUN' && week.includes(a.startTime.slice(0, 10))), (a) => a.distanceM) / 1000;
  const planned = plan.filter((e) => e.type === 'STRENGTH').length;
  const runs = plan.filter((e) => e.type === 'RUN');
  const running = goals.weekKmGoal ? { value: km, goal: Number(goals.weekKmGoal), unit: 'km' } : { value: runs.filter((e) => e.record).length, goal: runs.length || null, unit: 'runs' };
  const rings = [
    { key: 'plan', value: tasks.filter((x) => x.status === 'DONE').length, goal: tasks.length, note: 'on this day' },
    { key: 'gym', value: workouts.filter((w) => week.includes(w.date)).length, goal: Number(goals.weekGymGoal) || planned || null, note: 'this week' },
    { key: 'mind', value: habits.filter((h) => h.days.includes(day)).length, goal: habits.length, note: 'on this day' },
    { key: 'run', ...running, note: 'this week' },
  ].filter((r) => r.goal !== null).map((r) => ({ ...r, ...MODULES[r.key], share: r.goal ? r.value / r.goal : 0 }));
  return (
    <section className="panel day-rings" aria-label="Goals">
      <Rings rings={rings} label={rings.map((r) => `${r.label} ${Math.round(r.share * 100)}%`).join(', ')} />
      <ul>
        {rings.map((r) => <li key={r.key} data-tone={r.tone}><span>{r.label} <small>{r.note}</small></span><b>{fmt(r.value, 1)}<small>/{r.goal}{r.unit && ` ${r.unit}`}</small></b></li>)}
        <li className="more"><Link to="/level">Level {level}{points > 0 && <small data-tone="yellow" title="Points today"> +{points}</small>}</Link><Link to={`/stats?view=week&day=${day}`}>Your week</Link></li>
      </ul>
    </section>
  );
}

/** The day hour by hour: classes, tasks and training together. */
function DayPlan({ day }) {
  const days = useMemo(() => [day], [day]);
  return (
    <Panel title="Day plan" icon={CalendarDays} tone="blue" className="day-plan" action={<Link to={`/calendar?day=${day}`}>Whole week</Link>}>
      <Schedule days={days} />
    </Panel>
  );
}

function DayTasks({ day }) {
  const discard = useDiscard();
  const tasks = useList('tasks');
  const save = useSave('tasks');
  const [title, setTitle] = useState('');
  const [editing, setEditing] = useState(null);
  const line = readLine(title);
  const target = line.dayGiven ? line.date : day;
  const said = line.title && line.understood ? describe({ ...line, date: target === day ? null : target }) : [];
  const list = tasks.filter((x) => dayOfTask(x) === day || (day === today() && isLate(x))).sort(byUrgency);
  const add = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    // A line of which nothing is left as a name is a name itself.
    const task = line.title ? taskFrom({ ...line, date: target }, day) : taskFrom({ title: title.trim() }, day);
    save.mutate(task, { onSuccess: () => { setTitle(''); if (target !== day && line.title) toast(`Added: ${line.title}, ${sayDay(target)}`); } });
  };
  return (
    <Panel title="Tasks" icon={MODULES.plan.icon} tone="blue" action={<Link to="/tasks">All</Link>}>
      <form className="inline-add" onSubmit={add}>
        <input aria-label="New task for this day" placeholder="New task for this day" maxLength={255} value={title} onChange={(e) => setTitle(e.target.value)} />
        <IconButton icon={Plus} label="Add task" type="submit" disabled={!title.trim()} />
        {said.length > 0 && <Understood parts={said} />}
      </form>
      {list.length > 0 && <ul className="rows">{list.map((x) => <TaskRow key={x.id} task={x} onEdit={setEditing} showDay={dayOfTask(x) !== day} {...(repeats(x) && { deleteLabel: 'Skip this one', onDelete: () => discard({ kind: 'task', item: x, title: x.title }) })} />)}</ul>}
      {editing && <Modal title="Task" onClose={() => setEditing(null)}><TaskForm task={editing} onDone={() => setEditing(null)} /></Modal>}
    </Panel>
  );
}

function DayExams({ day }) {
  const exams = useList('exams').filter((e) => e.startsAt.slice(0, 10) >= day && daysBetween(day, e.startsAt) <= 14).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  if (!exams.length) return null;
  return (
    <Panel title="Exams" icon={MODULES.study.icon} tone="purple" action={<Link to="/study">Studies</Link>}>
      <ul className="rows">
        {exams.map((e) => {
          const days = daysBetween(day, e.startsAt);
          return (
            <li key={`e${e.id}`} className="line exam"><span className="countdown">{days ? <><b>{days}</b><small>{dayWord(days)}</small></> : <small>today</small>}</span>
              <span><b>{e.title}</b><small>{[EXAM_KINDS.find((k) => k.id === e.kind)?.label, formatDay(e.startsAt), timeOf(e.startsAt), e.room].filter(Boolean).join(', ')}</small></span></li>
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

const FACES = { 1: Angry, 2: Frown, 3: Meh, 4: Smile, 5: Laugh };

function DayNote({ day }) {
  const log = useList('days').find((d) => d.date === day) ?? {};
  const save = useAction((changes) => api(`days/${day}`, { method: 'PUT', body: changes }), ['days']);
  const saved = log.note ?? '';
  const [note, setNote] = useState(saved);
  // A note written on the other device appears here, unless something is being written.
  const [known, setKnown] = useState(saved);
  if (saved !== known) {
    setKnown(saved);
    if (note === known) setNote(saved);
  }
  return (
    <Panel title="How was your day?" icon={Heart} tone="red">
      <div className="moods" role="group" aria-label="Mood">
        {MOODS.map(({ id, label, tone }) => {
          const Face = FACES[id];
          return (
            <button key={id} type="button" data-tone={tone} aria-pressed={log.mood === id} onClick={() => save.mutate({ mood: log.mood === id ? 0 : id, ...(note !== saved && { note }) })}>
              <span className="face"><Face aria-hidden="true" /></span><span>{label}</span>
            </button>
          );
        })}
      </div>
      <textarea rows={2} maxLength={4000} aria-label="Note of the day" placeholder="A few words about the day" value={note}
        onChange={(e) => setNote(e.target.value)} onBlur={() => note !== saved && save.mutate({ note })} />
    </Panel>
  );
}

function DayTraining({ day }) {
  const all = useList('workouts');
  const workouts = all.filter((w) => w.date === day);
  const busy = loadDraft(all) !== null;
  const activities = useList('activities');
  const volume = useVolume();
  const plan = useWeekPlan(day);
  const off = timeOffOn(day, useList('time-off'));
  const planned = plan.filter((e) => e.day === day && e.state !== 'done');
  const mine = activities.filter((a) => a.startTime.startsWith(day)).sort((a, b) => a.startTime.localeCompare(b.startTime));
  return (
    <Panel title="Training" icon={MODULES.gym.icon} tone="orange" action={planned.length ? <Link to="/training">Plan</Link> : <Link to="/training?new=1">Start workout</Link>}>
      {!planned.length && !workouts.length && !mine.length && <Empty>{off ? `${TIME_OFF.find((k) => k.id === off.kind).label}, no training planned.` : plan.length ? 'A rest day.' : 'No training on this day.'}</Empty>}
      <ul className="rows">
        {planned.map((e) => <SessionLine key={e.key} entry={e} />)}
        {workouts.map((w) => (
          <li key={`w${w.id}`} className="line"><Tile icon={MODULES.gym.icon} tone="orange" /><span><b>{w.name}</b><small>{groupSets(w.sets).map((g) => g.exercise).join(', ')}</small></span>
            <span className="line-end">{fmt(volume(w.sets))} kg<small>{w.sets.length} {w.sets.length === 1 ? 'set' : 'sets'}</small></span>
            {!busy && <span className="row-actions"><Link className="icon-btn" aria-label={`Edit: ${w.name}`} title="Edit" to={`/training?view=log&edit=${w.id}`}><Pencil aria-hidden="true" /></Link></span>}</li>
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
