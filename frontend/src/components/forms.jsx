import { Link } from 'react-router-dom';
import { Map as MapIcon } from 'lucide-react';
import { useSave } from '../lib/api';
import { ACTIVITY_TYPES, CATEGORIES, PRIORITIES, REPEATS } from '../lib/catalog';
import { timeOf, today } from '../lib/dates';
import { clock, num, parseClock, round } from '../lib/format';
import { toast } from '../lib/toast';
import { runLink } from '../lib/training';
import { useFields } from '../lib/useFields';
import { Field, FormActions, NumberField, Select } from './ui';

// `removal` of a form: { onDelete, deleteLabel } where the thing can be deleted from the form as well.
const submit = (action) => (e) => { e.preventDefault(); action(); };

/** Saves and closes; the button stays disabled while the request is on its way. */
function useSubmit(name, onDone) {
  const save = useSave(name);
  return { busy: save.isPending, send: (item) => save.mutate(item, { onSuccess: () => { toast('Saved'); onDone(); } }) };
}

/** `preset` holds values for a new task, such as those read from a typed line. */
export function TaskForm({ task, preset, date, time = '', category = 'Other', onDone, removal }) {
  const { busy, send } = useSubmit('tasks', onDone);
  const { values: v, field } = useFields({
    title: '', description: '', category, priority: 'MEDIUM', repeat: 'NONE', ...preset, ...task,
    date: task ? task.dueDate?.slice(0, 10) : preset?.date ?? date ?? today(), time: task ? timeOf(task.dueDate) : preset?.time ?? time,
  });
  const dueDate = v.date ? `${v.date}T${v.time || '00:00'}:00` : null;
  const save = () => send({
    id: task?.id, status: task?.status ?? 'TODO', title: v.title.trim(), description: v.description || null, category: v.category,
    priority: v.priority, repeat: v.repeat, dueDate, durationMin: num(v.durationMin) || null,
    // A date typed here is meant for good: the next occurrences follow it.
    repeatFrom: task?.dueDate === dueDate ? task.repeatFrom : null,
  });
  return (
    <form className="form" onSubmit={submit(save)}>
      <Field wide label="What needs doing?" required maxLength={255} data-first {...field('title')} />
      <Field label="Day" type="date" {...field('date')} />
      <Field label="Time" type="time" {...field('time')} />
      <NumberField label="Length (min)" placeholder="60" pattern="[1-9][0-9]{0,3}" {...field('durationMin')} />
      <Select label="Category" options={CATEGORIES} {...field('category')} />
      <Select label="Priority" options={PRIORITIES} {...field('priority')} />
      <Select label="Repeat" options={REPEATS} {...field('repeat')} />
      <Field wide as="textarea" label="Note" rows={3} maxLength={4000} {...field('description')} />
      <FormActions onCancel={onDone} busy={busy} {...removal} />
    </form>
  );
}

export function ActivityForm({ activity, date, onDone, removal }) {
  const { busy, send } = useSubmit('activities', onDone);
  const { values: v, field } = useFields({
    type: 'RUN', name: '', notes: '', avgHr: '', calories: '', elevationM: '', ...activity,
    date: activity?.startTime.slice(0, 10) ?? date ?? today(), time: activity?.startTime.slice(11, 16) ?? '12:00',
    km: activity?.distanceM ? round(activity.distanceM / 1000, 2) : '', duration: activity ? clock(activity.durationS) : '',
  });
  const seconds = parseClock(v.duration);
  const km = num(v.km);
  const save = () => {
    if (!seconds) return toast('Enter the time as minutes:seconds, for example 45:30.', { error: true });
    return send({
      ...activity, type: v.type, name: v.name || null, notes: v.notes || null, startTime: `${v.date}T${v.time}:00`,
      distanceM: km === null ? null : km * 1000, durationS: seconds, avgHr: num(v.avgHr), calories: num(v.calories), elevationM: num(v.elevationM),
    });
  };
  return (
    <form className="form" onSubmit={submit(save)}>
      {activity?.stravaId && <Link className="btn wide" to={runLink(activity)}><MapIcon />Map, kilometres and charts</Link>}
      <Select label="Type" options={ACTIVITY_TYPES} {...field('type')} />
      <Field label="Name" maxLength={255} {...field('name')} />
      <Field label="Day" type="date" required {...field('date')} />
      <Field label="Start" type="time" required {...field('time')} />
      <NumberField label="Distance (km)" data-first {...field('km')} />
      <Field label="Time" placeholder="45:30" required autoComplete="off" {...field('duration')}
        hint={km && seconds ? `Pace ${clock(seconds / km)} /km` : null} />
      <NumberField label="Average heart rate" {...field('avgHr')} pattern="[0-9]*" />
      <NumberField label="Elevation gain (m)" {...field('elevationM')} pattern="[0-9]*" />
      <Field wide as="textarea" label="Note" rows={2} maxLength={4000} {...field('notes')} />
      <FormActions onCancel={onDone} busy={busy} {...removal} />
    </form>
  );
}

export function WeightForm({ metric, date, onDone }) {
  const { busy, send } = useSubmit('body', onDone);
  const { values: v, field } = useFields({ weight: '', date: date ?? today(), ...metric });
  return (
    <form className="form" onSubmit={submit(() => send({ id: metric?.id, date: v.date, weight: num(v.weight) }))}>
      <NumberField label="Weight (kg)" required data-first {...field('weight')} />
      <Field label="Day" type="date" required max={today()} {...field('date')} />
      <FormActions onCancel={onDone} busy={busy} />
    </form>
  );
}

export function HabitForm({ habit, onDone }) {
  const { busy, send } = useSubmit('habits', onDone);
  const { values: v, field } = useFields({ name: '', weeklyTarget: 7, ...habit });
  return (
    <form className="form" onSubmit={submit(() => send({ id: habit?.id, name: v.name.trim(), weeklyTarget: Number(v.weeklyTarget) }))}>
      <Field wide label="Habit" placeholder="For example: stretching" required maxLength={255} data-first {...field('name')} />
      <Field wide as="select" label="How many times a week" {...field('weeklyTarget')}>
        {[7, 6, 5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n === 7 ? 'Every day' : `${n}×`}</option>)}
      </Field>
      <FormActions onCancel={onDone} busy={busy} />
    </form>
  );
}
