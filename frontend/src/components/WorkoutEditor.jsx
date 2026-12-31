import { useEffect, useMemo, useState } from 'react';
import { Check, Equal, Hourglass, Plus, TrendingDown, TrendingUp, Weight, X } from 'lucide-react';
import { useList, useSave, useSettings } from '../lib/api';
import { EXERCISES } from '../lib/catalog';
import { today } from '../lib/dates';
import { countOf, parseHold, setText, volume } from '../lib/fitness';
import { fmt, num } from '../lib/format';
import { AWAY } from '../lib/phone';
import { goalText, isHold, lastSets, likely, nextHold, nextWeight } from '../lib/progress';
import { startRest, stopRest } from '../lib/rest';
import { toast } from '../lib/toast';
import { useAwake } from '../lib/useAwake';
import { clearDraft, isUntouched, saveDraft, toText } from '../lib/workoutDraft';
import ExerciseSettings from './ExerciseSettings';
import { Button, Field, IconButton, NumberField, Panel } from './ui';

const REST_MIN = 2; // where the plan does not say
const undone = (set) => !set.reps && !set.seconds;

/** A session in progress is kept in the browser until saved, so closing the window does not lose it. */
export default function WorkoutEditor({ initial, onDone }) {
  const workouts = useList('workouts');
  const settings = useSettings();
  const save = useSave('workouts');
  const [draft, setDraft] = useState(initial);
  const [adding, setAdding] = useState('');
  const [open, setOpen] = useState(null); // the exercise whose settings are open
  const change = (changes) => setDraft((d) => ({ ...d, ...changes }));

  useEffect(() => { saveDraft(draft); }, [draft]);

  const names = useMemo(() => [...new Set([...workouts.flatMap((w) => w.sets.map((s) => s.exercise)), ...EXERCISES.map((e) => e.label)])], [workouts]);
  const previous = useMemo(() => lastSets(workouts, draft.date, draft.id), [workouts, draft.date, draft.id]);
  const live = !draft.id && draft.startedAt && draft.date === today();
  useAwake(AWAY && Boolean(live));
  const [resting, setResting] = useState(() => localStorage.getItem('restTimer') !== 'off');
  const switchRest = () => {
    localStorage.setItem('restTimer', resting ? 'off' : 'on');
    if (resting) stopRest();
    setResting(!resting);
  };

  const setExercise = (index, update) => change({ exercises: draft.exercises.map((e, i) => (i === index ? { ...e, ...update(e) } : e)) });
  // The sets still to be done take over a changed weight.
  const setWeight = (index, setIndex, weight) => setExercise(index, (e) => ({
    sets: e.sets.map((s, i) => (i === setIndex || (i > setIndex && undone(s) && s.weight === e.sets[setIndex].weight) ? { ...s, weight } : s)),
  }));
  /** With another step the plan asks for another weight. The sets still to be done take it over, unless their weight was typed in. */
  const reweigh = (exercise, before, after) => setDraft((d) => ({ ...d, exercises: d.exercises.map((e) => {
    if (e.exercise !== exercise || !e.plan) return e;
    const [old, next] = [before, after].map((s) => nextWeight(previous.get(exercise), { ...e.plan, exercise }, s)?.weight);
    return next ? { ...e, sets: e.sets.map((s) => (undone(s) && num(s.weight) === old ? { ...s, weight: String(next) } : s)) } : e;
  }) }));
  /** `result` is { reps } or { seconds }. */
  const setResult = (index, setIndex, result) => {
    const { sets: mine, plan } = draft.exercises[index];
    // A set that got its result is over: time to rest, unless it was the last one.
    const more = draft.exercises.some((e, i) => e.sets.some((s, j) => undone(s) && !(i === index && j === setIndex)));
    if (live && resting && more && undone(mine[setIndex]) && (num(result.reps) > 0 || parseHold(result.seconds))) startRest((plan?.restMin || REST_MIN) * 60);
    setExercise(index, (e) => ({ sets: e.sets.map((s, i) => (i === setIndex ? { ...s, ...result } : s)) }));
  };
  /** One press writes down what the set most likely came to; another one takes it back. With nothing to go by the field opens. */
  const tick = (e, index, setIndex) => {
    const { exercise, sets: mine } = draft.exercises[index];
    const field = holds[index] ? 'seconds' : 'reps';
    const done = !undone(mine[setIndex]);
    const result = done ? '' : likely({ ...mine[setIndex], weight: num(mine[setIndex].weight) ?? 0 }, previous.get(exercise)?.[setIndex], holds[index]);
    if (result === null) e.currentTarget.parentElement.querySelector('label:last-of-type input').focus();
    else setResult(index, setIndex, { [field]: String(result) });
  };
  const addExercise = (e) => {
    e.preventDefault();
    const exercise = adding.trim();
    if (!exercise) return;
    change({ exercises: [...draft.exercises, { exercise, sets: previous.has(exercise) ? toText(previous.get(exercise)) : [{ weight: '', reps: '', seconds: '' }] }] });
    setAdding('');
  };

  const holds = draft.exercises.map((e) => isHold(e.exercise, e.plan?.reps, [...(previous.get(e.exercise) ?? []), ...e.sets]));
  // Sets without a result were planned but not done.
  const sets = draft.exercises
    .flatMap((e, i) => e.sets.map((s) => (holds[i] ? { exercise: e.exercise, weight: 0, reps: 0, seconds: parseHold(s.seconds) } : { exercise: e.exercise, weight: num(s.weight) ?? 0, reps: num(s.reps) ?? 0 })))
    .filter((s) => s.reps > 0 || s.seconds > 0);

  const finish = () => {
    if (!sets.length) return toast('Enter the reps or seconds of at least one set.', { error: true });
    const elapsed = draft.startedAt ? Math.round((Date.now() - draft.startedAt) / 60000) : 0;
    const durationMin = num(draft.durationMin) ?? (elapsed >= 5 && elapsed <= 300 ? elapsed : null);
    return save.mutate(
      { id: draft.id, date: draft.date, name: draft.name.trim() || 'Training', durationMin, notes: draft.notes || null, sets },
      { onSuccess: () => { clearDraft(); stopRest(); toast('Workout saved'); onDone(); } },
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
            {e.goal && <p className="exercise-goal">{e.goal}</p>}
            <p className="muted">{previous.has(e.exercise) ? `Last time: ${previous.get(e.exercise).map(setText).join(', ')}` : 'First time'}</p>
            {e.plan && <Advice next={(holds[i] ? nextHold : nextWeight)(previous.get(e.exercise), { ...e.plan, exercise: e.exercise }, settings)} />}
            {e.sets.map((s, j) => (
              <div key={j} className={holds[i] ? 'set hold' : 'set'}>
                <button type="button" className="set-tick" aria-pressed={!undone(s)} aria-label={`Set ${j + 1} done`} title={undone(s) ? 'Done as planned' : 'Not done'} onClick={(ev) => tick(ev, i, j)}>{undone(s) ? j + 1 : <Check aria-hidden="true" />}</button>
                {holds[i] ? (
                  <label><input inputMode="numeric" aria-label={`Seconds, set ${j + 1}`} title="Seconds, or minutes as 1:30" maxLength={5} placeholder={goalText(s.target, true)} value={s.seconds ?? ''} onChange={(ev) => setResult(i, j, { seconds: ev.target.value })} /> seconds</label>
                ) : (
                  <>
                    <label><input inputMode="decimal" aria-label={`Weight, set ${j + 1}`} value={s.weight} onChange={(ev) => setWeight(i, j, ev.target.value)} /> kg</label>
                    <label><input inputMode="numeric" aria-label={`Reps, set ${j + 1}`} placeholder={s.target} value={s.reps} onChange={(ev) => setResult(i, j, { reps: ev.target.value })} /> reps</label>
                  </>
                )}
                <IconButton icon={X} label={`Delete set ${j + 1}`} onClick={() => setExercise(i, (x) => ({ sets: x.sets.filter((_, k) => k !== j) }))} />
              </div>
            ))}
            <div className="exercise-foot">
              <Button quiet onClick={() => setExercise(i, (x) => ({ sets: [...x.sets, { weight: '', reps: '', seconds: '', ...x.sets.at(-1) }] }))}><Plus />Add set</Button>
              {!holds[i] && <CountButton count={countOf(e.exercise, settings)} onClick={() => setOpen(e.exercise)} />}
            </div>
          </section>
        ))}
        <form className="exercise add" onSubmit={addExercise}>
          <Field label="Add exercise" list="exercise-names" autoComplete="off" maxLength={255} value={adding} onChange={(e) => setAdding(e.target.value)} />
          <datalist id="exercise-names">{names.map((n) => <option key={n} value={n} />)}</datalist>
          <Button type="submit" disabled={!adding.trim()}><Plus />Add</Button>
        </form>
      </div>
      <div className="editor-foot">
        <span className="muted">Sets: <b>{sets.length}</b> · Volume: <b>{fmt(volume(sets, settings))} kg</b></span>
        <span className="button-row">
          {live && <Button aria-pressed={resting} onClick={switchRest}><Hourglass />Rest timer: {resting ? 'on' : 'off'}</Button>}
          <Button quiet onClick={() => { if (isUntouched(draft, workouts) || window.confirm(draft.id ? 'Discard your changes?' : 'Discard this workout?')) { clearDraft(); stopRest(); onDone(); } }}>{draft.id ? 'Cancel' : 'Discard'}</Button>
        </span>
      </div>
      {open && <ExerciseSettings exercise={open} set={sets.findLast((s) => s.exercise === open && s.weight > 0) ?? previous.get(open)?.at(-1)} onChange={(before, after) => reweigh(open, before, after)} onClose={() => setOpen(null)} />}
    </Panel>
  );
}

const CountButton = ({ count: { times, text }, onClick }) => (
  <button type="button" className="count-as" title="How the weight is counted and goes up" onClick={onClick}><Weight aria-hidden="true" />{times > 1 ? `× ${times}, ${text}` : 'Counted once'}</button>
);

/** The weight for today and why. It is already filled in; the user has the last word. */
function Advice({ next }) {
  if (!next) return null;
  const Icon = next.change > 0 ? TrendingUp : next.change < 0 ? TrendingDown : Equal;
  return <p className="advice" data-tone={next.change > 0 ? 'green' : next.change < 0 ? 'yellow' : undefined}><Icon aria-hidden="true" /><span>{next.weight > 0 && <b>Today {fmt(next.weight, 2)} kg. </b>}{next.why}</span></p>;
}
