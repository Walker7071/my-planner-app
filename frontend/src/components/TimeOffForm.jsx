import { useMemo } from 'react';
import { api, useAction, useList, useRemove } from '../lib/api';
import { TIME_OFF } from '../lib/catalog';
import { formatDay, today } from '../lib/dates';
import { hourOf } from '../lib/schedule';
import { aroundTimeOff } from '../lib/timeOff';
import { toast } from '../lib/toast';
import { timeOffOn } from '../lib/training';
import { useFields } from '../lib/useFields';
import { useDayLists } from '../lib/useTraining';
import { Field, FormActions, Select } from './ui';

const DATE = { weekday: 'short', day: 'numeric', month: 'short' };
const WAYS = [{ id: 'skip', label: 'Skip it' }, { id: 'move', label: 'Move to free days' }];

/** Days without training: a holiday, an illness, exam weeks. Before saving it says what becomes of every planned session. */
export default function TimeOffForm({ off, onDone }) {
  const lists = useDayLists();
  const others = useList('time-off').filter((o) => o.id !== off?.id);
  const remove = useRemove('time-off');
  const save = useAction(async ({ changes, ...item }) => {
    await api(item.id ? `time-off/${item.id}` : 'time-off', { method: item.id ? 'PUT' : 'POST', body: item });
    for (const session of changes) await api(`training-sessions/${session.id}`, { method: 'PUT', body: session });
  }, ['time-off', 'training-sessions']);
  const { values: v, field } = useFields({ kind: 'HOLIDAY', startsOn: today(), endsOn: today(), way: 'skip', ...off });
  const valid = Boolean(v.startsOn && v.endsOn && v.startsOn <= v.endsOn);
  const item = useMemo(() => ({ id: off?.id, kind: v.kind, startsOn: v.startsOn, endsOn: v.endsOn }), [off, v.kind, v.startsOn, v.endsOn]);
  const plan = useMemo(() => (valid ? aroundTimeOff(item, lists, v.way === 'move') : { skipped: [], moved: [], changes: [] }), [valid, item, lists, v.way]);

  const submit = (e) => {
    e.preventDefault();
    if (!valid) return toast('The last day must not be before the first one.', { error: true });
    const overlap = others.find((o) => timeOffOn(v.startsOn, [o]) || timeOffOn(o.startsOn, [item]));
    if (overlap) return toast(`There is already time off from ${formatDay(overlap.startsOn)} to ${formatDay(overlap.endsOn)}.`, { error: true });
    return save.mutate({ ...item, changes: plan.changes }, { onSuccess: () => { toast('Saved'); onDone(); } });
  };
  return (
    <form className="form" onSubmit={submit}>
      <Field label="First day" type="date" required data-first {...field('startsOn')} />
      <Field label="Last day" type="date" required min={v.startsOn} {...field('endsOn')} />
      <Select label="Why" options={TIME_OFF} {...field('kind')} />
      <Select label="Training planned for these days" options={WAYS} {...field('way')} />
      <div className="wide">
        {plan.moved.length + plan.skipped.length === 0 && <p className="muted">No training is planned for these days.</p>}
        <ul className="set-list off-list">
          {plan.moved.map(({ entry, day, from }) => <li key={entry.key}><span>{entry.title}, {formatDay(entry.day, DATE)}</span><b>to {[formatDay(day, DATE), from !== null && hourOf(from)].filter(Boolean).join(', ')}</b></li>)}
          {plan.skipped.map((entry) => <li key={entry.key}><span>{entry.title}, {formatDay(entry.day, DATE)}</span><span className="muted">skipped</span></li>)}
        </ul>
      </div>
      <p className="wide muted small">Free days are looked for in the same week. Skipped training does not count as missed, and on the Training page you can bring single workouts back.</p>
      <FormActions onCancel={onDone} busy={save.isPending} onDelete={off && (() => { remove.mutate({ item: off }); onDone(); })} />
    </form>
  );
}
