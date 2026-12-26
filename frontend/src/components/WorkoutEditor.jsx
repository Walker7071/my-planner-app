import { useEffect, useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useList, useSave } from '../lib/api';
import { EXERCISES } from '../lib/catalog';
import { groupSets, volume } from '../lib/fitness';
import { fmt, num } from '../lib/format';
import { toast } from '../lib/toast';
import { clearDraft, saveDraft, toText } from '../lib/workoutDraft';
import { Button, Field, IconButton, NumberField, Panel } from './ui';

/** A session in progress is kept in the browser until saved, so closing the window does not lose it. */
export default function WorkoutEditor({ initial, onDone }) {
  const workouts = useList('workouts');
  const save = useSave('workouts');
  const [draft, setDraft] = useState(initial);
  const [adding, setAdding] = useState('');
  const change = (changes) => setDraft((d) => ({ ...d, ...changes }));

  useEffect(() => { saveDraft(draft); }, [draft]);

  const names = useMemo(() => [...new Set([...workouts.flatMap((w) => w.sets.map((s) => s.exercise)), ...EXERCISES.map((e) => e.label)])], [workouts]);
  const previous = useMemo(() => {
    const map = new Map();
    for (const w of [...workouts].filter((x) => x.id !== draft.id).sort((a, b) => a.date.localeCompare(b.date))) {
      for (const g of groupSets(w.sets)) map.set(g.exercise, g.sets);
    }
    return map;
  }, [workouts, draft.id]);

  const setExercise = (index, update) => change({ exercises: draft.exercises.map((e, i) => (i === index ? { ...e, ...update(e) } : e)) });
  const setValue = (index, setIndex, changes) => setExercise(index, (e) => ({ sets: e.sets.map((s, i) => (i === setIndex ? { ...s, ...changes } : s)) }));
  const addExercise = (e) => {
    e.preventDefault();
    const exercise = adding.trim();
    if (!exercise) return;
    change({ exercises: [...draft.exercises, { exercise, sets: previous.has(exercise) ? toText(previous.get(exercise)) : [{ weight: '', reps: '' }] }] });
    setAdding('');
  };

  // Sets without repetitions were planned but not done.
  const sets = draft.exercises.flatMap((e) => e.sets.map((s) => ({ exercise: e.exercise, weight: num(s.weight) ?? 0, reps: num(s.reps) ?? 0 }))).filter((s) => s.reps > 0);

  const finish = () => {
    if (!sets.length) return toast('Enter the reps for at least one set.', { error: true });
    const elapsed = draft.startedAt ? Math.round((Date.now() - draft.startedAt) / 60000) : 0;
    const durationMin = num(draft.durationMin) ?? (elapsed >= 5 && elapsed <= 300 ? elapsed : null);
    return save.mutate(
      { id: draft.id, date: draft.date, name: draft.name.trim() || 'Training', durationMin, notes: draft.notes || null, sets },
      { onSuccess: () => { clearDraft(); toast('Workout saved'); onDone(); } },
    );
  };

  return (
    <Panel title={draft.id ? 'Edit workout' : 'Workout in progress'} className="grow" action={<Button primary onClick={finish} disabled={save.isPending}>Save workout</Button>}>
      <div className="form four">
        <Field label="Name" placeholder="For example: Push" maxLength={255} value={draft.name} onChange={(e) => change({ name: e.target.value })} />
        <Field label="Day" type="date" required value={draft.date} onChange={(e) => e.target.value && change({ date: e.target.value })} />
        <NumberField label="Time (min)" placeholder="auto" value={draft.durationMin} onChange={(e) => change({ durationMin: e.target.value })} />
        <Field label="Note" maxLength={4000} value={draft.notes} onChange={(e) => change({ notes: e.target.value })} />
      </div>
      <div className="exercises">
        {draft.exercises.map((e, i) => (
          <section key={i} className="exercise">
            <div className="panel-head"><h3>{e.exercise}</h3><IconButton icon={X} label={`Delete: ${e.exercise}`} onClick={() => change({ exercises: draft.exercises.filter((_, x) => x !== i) })} /></div>
            <p className="muted">{previous.has(e.exercise) ? `Last time: ${previous.get(e.exercise).map((s) => (s.weight ? `${fmt(s.weight, 2)}×${s.reps}` : s.reps)).join(', ')}` : 'First time'}</p>
            {e.sets.map((s, j) => (
              <div key={j} className="set">
                <span>{j + 1}</span>
                <label><input inputMode="decimal" aria-label={`Weight, set ${j + 1}`} value={s.weight} onChange={(ev) => setValue(i, j, { weight: ev.target.value })} /> kg</label>
                <label><input inputMode="numeric" aria-label={`Reps, set ${j + 1}`} placeholder={s.target} value={s.reps} onChange={(ev) => setValue(i, j, { reps: ev.target.value })} /> reps</label>
                <IconButton icon={X} label={`Delete set ${j + 1}`} onClick={() => setExercise(i, (x) => ({ sets: x.sets.filter((_, k) => k !== j) }))} />
              </div>
            ))}
            <Button quiet onClick={() => setExercise(i, (x) => ({ sets: [...x.sets, { weight: '', reps: '', ...x.sets.at(-1) }] }))}><Plus />Add set</Button>
          </section>
        ))}
        <form className="exercise add" onSubmit={addExercise}>
          <Field label="Add exercise" list="exercise-names" autoComplete="off" maxLength={255} value={adding} onChange={(e) => setAdding(e.target.value)} />
          <datalist id="exercise-names">{names.map((n) => <option key={n} value={n} />)}</datalist>
          <Button type="submit" disabled={!adding.trim()}><Plus />Add</Button>
        </form>
      </div>
      <div className="editor-foot">
        <span className="muted">Sets: <b>{sets.length}</b> · Volume: <b>{fmt(volume(sets))} kg</b></span>
        <Button quiet onClick={() => { if (!sets.length || window.confirm('Discard this workout?')) { clearDraft(); onDone(); } }}>{draft.id ? 'Cancel' : 'Discard'}</Button>
      </div>
    </Panel>
  );
}
