import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useList, useRemove, useSave } from '../lib/api';
import { ACTIVITY_TYPES, EXERCISES, RUN_KINDS } from '../lib/catalog';
import { formatDay, today, weekDays, weekdayOf } from '../lib/dates';
import { num } from '../lib/format';
import { toast } from '../lib/toast';
import { minutesOf } from '../lib/study';
import { hourOf, usualLength } from '../lib/schedule';
import { DAY_PARTS } from '../lib/training';
import { useBackToPlan } from '../lib/useDiscard';
import { useFields } from '../lib/useFields';
import { useReschedule } from '../lib/useReschedule';
import { Button, Field, FormActions, IconButton, NumberField, Select } from './ui';

const TYPES = [{ id: 'STRENGTH', label: 'Gym' }, ...ACTIVITY_TYPES.filter((t) => t.id !== 'STRENGTH')];
const WHEN = [{ id: '', label: 'Any time' }, ...DAY_PARTS, { id: 'HOUR', label: 'At a set hour' }];
const NO_PLAN = '';

/** Training that comes back every week on the same day. */
export function SessionForm({ session, weekday = 1, onDone }) {
  const plans = useList('workout-plans');
  const save = useSave('training-sessions');
  const remove = useRemove('training-sessions');
  const days = weekDays(today());
  const { values: v, field } = useFields({
    weekday, type: 'STRENGTH', distanceKm: '', durationMin: '', note: '', startsOn: today(), endsOn: '', ...session,
    title: session?.title ?? '',
    plan: session ? plans.find((p) => p.name === session.title)?.name ?? NO_PLAN : plans[0]?.name ?? NO_PLAN,
    when: session?.startsAt ? 'HOUR' : session?.part ?? '', hour: session?.startsAt?.slice(0, 5) ?? '18:00',
  });
  const gym = v.type === 'STRENGTH';
  const planned = gym && v.plan !== NO_PLAN;
  const submit = (e) => {
    e.preventDefault();
    if (v.endsOn && v.endsOn < v.startsOn) return toast('The last day must not be before the first one.', { error: true });
    return save.mutate({
      id: session?.id, weekday: Number(v.weekday), type: v.type, title: planned ? v.plan : v.title.trim(),
      part: v.when && v.when !== 'HOUR' ? v.when : null, startsAt: v.when === 'HOUR' ? v.hour : null,
      distanceKm: gym ? null : num(v.distanceKm) || null, durationMin: num(v.durationMin) || null, moves: (session?.moves ?? []).filter((m) => weekdayOf(m.date) === Number(v.weekday)), note: v.note?.trim() || null, startsOn: v.startsOn, endsOn: v.endsOn || null,
    }, { onSuccess: () => { toast('Saved'); onDone(); } });
  };
  return (
    <form className="form" onSubmit={submit}>
      <Field as="select" label="Every" {...field('weekday')}>{days.map((d, i) => <option key={d} value={i + 1}>{formatDay(d, { weekday: 'long' })}</option>)}</Field>
      <Select label="Training" options={TYPES} {...field('type')} />
      {gym && plans.length > 0 && <Select wide label="Plan" options={[...plans.map((p) => ({ id: p.name, label: p.name })), { id: NO_PLAN, label: 'Without a plan' }]} {...field('plan')} />}
      {!planned && <Field wide label="Name" placeholder={gym ? 'For example: Push' : 'For example: Easy run'} list={gym ? undefined : 'run-kinds'} autoComplete="off" required pattern=".*\S.*" maxLength={255} {...field('title')} />}
      <datalist id="run-kinds">{RUN_KINDS.map((k) => <option key={k} value={k} />)}</datalist>
      <Select label="When" options={WHEN} {...field('when')} />
      {v.when === 'HOUR' && <Field label="Hour" type="time" required {...field('hour')} />}
      <NumberField label="Length (min)" placeholder={String(usualLength('session', v.type))} pattern="[1-9][0-9]{0,3}" {...field('durationMin')} />
      {!gym && <NumberField label="Distance (km)" placeholder="optional" {...field('distanceKm')} />}
      <Field wide as="textarea" label="Note" placeholder={gym ? undefined : 'For example: 6 × 800 m, 2 min easy between them'} rows={2} maxLength={4000} {...field('note')} />
      <Field label="First day" type="date" required {...field('startsOn')} />
      <Field label="Last day" type="date" hint="Leave empty to keep going." {...field('endsOn')} />
      <FormActions onCancel={onDone} busy={save.isPending} onDelete={session && (() => { remove.mutate({ item: session }); onDone(); })} />
    </form>
  );
}

/** Another day or hour for one planned session, in its own week only. */
export function SessionOnceForm({ entry, onEvery, onDone, removal }) {
  const session = useList('training-sessions').find((s) => s.id === entry.item.id);
  const backToPlan = useBackToPlan();
  const reschedule = useReschedule();
  const { values: v, field } = useFields({ day: entry.day, hour: entry.from === null || entry.approx ? '' : hourOf(entry.from), length: String(entry.length) });
  const week = weekDays(entry.day);
  const submit = (e) => {
    e.preventDefault();
    // Without a new hour an evening session keeps its place in the evening.
    const from = v.hour ? minutesOf(v.hour) : entry.approx ? entry.from : null;
    reschedule(entry, { day: v.day, from, length: num(v.length) || entry.length });
    onDone();
  };
  return (
    <form className="form" onSubmit={submit}>
      <Field as="select" label="Day" data-first {...field('day')}>{week.map((d) => <option key={d} value={d}>{formatDay(d, { weekday: 'long', day: 'numeric', month: 'long' })}</option>)}</Field>
      <Field label="Hour" type="time" hint={entry.approx ? `Planned for the ${entry.when.toLowerCase()}.` : undefined} {...field('hour')} />
      <NumberField label="Length (min)" required pattern="[1-9][0-9]{0,3}" {...field('length')} />
      <p className="wide muted small">This changes only this one week.</p>
      <div className="wide button-row">
        <Button onClick={() => onEvery(session)}>Change every week</Button>
        {entry.item.moved && <Button onClick={() => { backToPlan(entry.item); onDone(); }}>Back to the plan</Button>}
      </div>
      <FormActions onCancel={onDone} {...removal} />
    </form>
  );
}

const EMPTY_ITEM = { exercise: '', sets: 3, reps: '8-10', tempo: '', rir: '', restMin: '' };

/** A gym workout to start from: exercises in order, each with sets, reps, tempo, reps in reserve and rest. */
export function PlanForm({ plan, onDone }) {
  const save = useSave('workout-plans', ['training-sessions']);
  const [name, setName] = useState(plan?.name ?? '');
  const [items, setItems] = useState(plan?.items ?? [EMPTY_ITEM]);
  const field = (index, key) => ({ value: items[index][key] ?? '', onChange: (e) => setItems(items.map((x, i) => (i === index ? { ...x, [key]: e.target.value } : x))) });
  const submit = (e) => {
    e.preventDefault();
    const clean = items.filter((i) => i.exercise.trim()).map((i) => ({
      exercise: i.exercise.trim(), sets: num(i.sets), reps: String(i.reps).trim(), tempo: i.tempo?.trim() || null, rir: i.rir?.trim() || null, restMin: num(i.restMin),
    }));
    if (!clean.length) return toast('Add at least one exercise.', { error: true });
    return save.mutate({ id: plan?.id, name: name.trim(), items: clean }, { onSuccess: () => { toast('Saved'); onDone(); } });
  };
  return (
    <form className="form" onSubmit={submit}>
      <Field wide label="Name" placeholder="For example: Push" required pattern=".*\S.*" maxLength={255} data-first value={name} onChange={(e) => setName(e.target.value)} />
      <div className="wide plan-items">
        {items.map((item, i) => (
          <div key={i} className="plan-item">
            <Field label="Exercise" list="plan-exercises" maxLength={255} autoComplete="off" {...field(i, 'exercise')} />
            <NumberField label="Sets" required pattern="[1-9][0-9]?" {...field(i, 'sets')} />
            <Field label="Reps" required pattern=".*\S.*" maxLength={255} autoComplete="off" {...field(i, 'reps')} />
            <Field label="Tempo" maxLength={20} autoComplete="off" {...field(i, 'tempo')} />
            <Field label="RIR" maxLength={20} autoComplete="off" {...field(i, 'rir')} />
            <NumberField label="Rest" {...field(i, 'restMin')} />
            <IconButton icon={X} label={`Delete exercise ${i + 1}`} onClick={() => setItems(items.filter((_, x) => x !== i))} />
          </div>
        ))}
        <datalist id="plan-exercises">{EXERCISES.map((e) => <option key={e.label} value={e.label} />)}</datalist>
        <Button quiet onClick={() => setItems([...items, { ...EMPTY_ITEM, ...items.at(-1), exercise: '' }])}><Plus />Add exercise</Button>
      </div>
      <p className="wide muted small">Tempo is seconds down, at the bottom, up and at the top. RIR is how many reps you leave in reserve. Rest is in minutes. For a plank and other holds write a time instead of reps: 30-45 s.</p>
      <FormActions onCancel={onDone} busy={save.isPending} />
    </form>
  );
}
