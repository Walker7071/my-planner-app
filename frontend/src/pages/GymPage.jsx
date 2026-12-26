import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChartColumn, ChartSpline, ClipboardList, Copy, Dumbbell, History, Pencil, Play, Plus, PersonStanding, Trash2, Trophy, Weight, X } from 'lucide-react';
import { Chart, Rank } from '../components/charts';
import { Button, Empty, Field, FormActions, IconButton, Modal, NumberField, PageHead, Panel, Stat, Stats } from '../components/ui';
import WorkoutEditor from '../components/WorkoutEditor';
import { useList, useRemove, useSave, useSettings } from '../lib/api';
import { EXERCISES, MUSCLES } from '../lib/catalog';
import { addDays, formatDay, formatPast, lastWeeks, today, weekDays, weekStart } from '../lib/dates';
import { groupSets, oneRepMax, records, volume } from '../lib/fitness';
import { fmt, num, sum } from '../lib/format';
import { toast } from '../lib/toast';
import { editDraft, loadDraft, newDraft } from '../lib/workoutDraft';

export default function GymPage() {
  const [params, setParams] = useSearchParams();
  const workouts = useList('workouts');
  const plans = useList('workout-plans');
  const remove = useRemove('workouts');
  const [draft, setDraft] = useState(() => loadDraft());
  const [limit, setLimit] = useState(8);
  const active = draft ?? (params.has('new') ? newDraft() : null);
  const close = () => { setDraft(null); setParams({}, { replace: true }); };
  const sorted = useMemo(() => [...workouts].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id), [workouts]);

  if (active) return <div className="page"><PageHead title="Gym" /><WorkoutEditor initial={active} onDone={close} /></div>;
  return (
    <div className="page fit">
      <PageHead title="Gym"><Button primary onClick={() => setDraft(newDraft())}><Play />Start workout</Button></PageHead>
      <Summary workouts={workouts} />
      <div className="gym grow">
        <div className="stack">
          <Plans plans={plans} onStart={(plan) => setDraft(newDraft(plan))} />
          <Panel title="History" icon={History}>
            {!sorted.length && <Empty>Saved workouts will appear here.</Empty>}
            <ul className="rows">
              {sorted.slice(0, limit).map((w) => (
                <li key={w.id} className="workout">
                  <div className="panel-head">
                    <div><b>{w.name}</b><small className="muted">{[formatDay(w.date, { weekday: 'short', day: 'numeric', month: 'short' }), w.durationMin && `${w.durationMin} min`, `${fmt(volume(w.sets))} kg`].filter(Boolean).join(', ')}</small></div>
                    <span className="row-actions">
                      <IconButton icon={Copy} label={`Repeat: ${w.name}`} onClick={() => setDraft({ ...editDraft(w), id: undefined, date: today(), durationMin: '', notes: '', startedAt: Date.now() })} />
                      <IconButton icon={Pencil} label={`Edit: ${w.name}`} onClick={() => setDraft(editDraft(w))} />
                      <IconButton icon={Trash2} label={`Delete: ${w.name}`} onClick={() => remove.mutate({ item: w })} />
                    </span>
                  </div>
                  <ul className="set-list">{groupSets(w.sets).map((g, i) => <li key={i}><span>{g.exercise}</span><span className="muted">{g.sets.map((s) => (s.weight ? `${fmt(s.weight, 2)}×${s.reps}` : s.reps)).join('  ')}</span></li>)}</ul>
                  {w.notes && <p className="muted">{w.notes}</p>}
                </li>
              ))}
            </ul>
            {sorted.length > limit && <Button quiet onClick={() => setLimit(limit + 20)}>Show more</Button>}
          </Panel>
        </div>
        <Progress workouts={sorted} />
      </div>
    </div>
  );
}

function Summary({ workouts }) {
  const goals = useSettings();
  const activities = useList('activities');
  const week = weekDays(today());
  const inWeek = workouts.filter((w) => week.includes(w.date));
  const month = workouts.filter((w) => w.date > addDays(today(), -30));
  const recorded = activities.filter((a) => a.type === 'STRENGTH' && week.includes(a.startTime.slice(0, 10)));
  return (
    <Stats>
        <Stat icon={Dumbbell} label="Workouts this week" value={inWeek.length} unit={goals.weekGymGoal ? `/ ${goals.weekGymGoal}` : ''} />
        <Stat icon={Weight} label="Volume this week" value={fmt(sum(inWeek, (w) => volume(w.sets)))} unit="kg" />
        <Stat icon={History} label="Workouts, 30 days" value={month.length} />
        {recorded.length > 0 && <Stat icon={Dumbbell} label="Strength on Strava this week" value={recorded.length} note={`${Math.round(sum(recorded, (a) => a.durationS) / 60)} min`} />}
    </Stats>
  );
}

function Progress({ workouts }) {
  const best = useMemo(() => records(workouts), [workouts]);
  const [chosen, setChosen] = useState('');
  const exercise = chosen || best[0]?.exercise;
  const history = [...workouts].reverse()
    .map((w) => ({ day: w.date, label: formatDay(w.date), value: Math.max(0, ...w.sets.filter((s) => s.exercise === exercise).map((s) => oneRepMax(s.weight, s.reps))) }))
    .filter((r) => r.value > 0);
  const weekly = lastWeeks(12).map((monday) => ({ label: formatDay(monday), value: sum(workouts.filter((w) => weekStart(w.date) === monday), (w) => volume(w.sets)) }));

  const muscleOf = new Map(EXERCISES.map((e) => [e.label, e.muscle]));
  const recent = workouts.filter((w) => w.date > addDays(today(), -7)).flatMap((w) => w.sets);
  const perMuscle = MUSCLES.map((m) => ({ label: m.label, value: recent.filter((s) => muscleOf.get(s.exercise) === m.label).length }));
  const other = recent.filter((s) => !muscleOf.has(s.exercise)).length;
  if (other) perMuscle.push({ label: 'Other', value: other });

  const pick = best.length > 0 && (
    <select aria-label="Exercise on the chart" value={exercise} onChange={(e) => setChosen(e.target.value)}>
      {best.map((r) => <option key={r.exercise}>{r.exercise}</option>)}
    </select>
  );

  return (
    <>
    <div className="stack">
      <Chart title="Estimated 1RM" icon={ChartSpline} action={pick} kind="line" data={history} series={[{ key: 'value', name: 'kg' }]} empty="Save a workout with weights to see your progress." />
      <Chart title="Volume per week" icon={ChartColumn} data={weekly} format={(v) => fmt(v)} series={[{ key: 'value', name: 'kg' }]} />
    </div>
    <div className="stack">
      <Panel title="Sets per muscle group, 7 days" icon={PersonStanding}>{recent.length ? <Rank rows={perMuscle} /> : <Empty>No data for this period.</Empty>}</Panel>
      {best.length > 0 && (
        <Panel title="Records" icon={Trophy}>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Exercise</th><th>Best set</th><th>1RM</th><th>Day</th></tr></thead>
              <tbody>{best.slice(0, 12).map((r) => <tr key={r.exercise}><td>{r.exercise}</td><td>{r.weight ? `${fmt(r.weight, 2)} kg × ${r.reps}` : `${r.reps} reps`}</td><td>{r.max ? fmt(r.max) : '–'}</td><td>{formatPast(r.date)}</td></tr>)}</tbody>
            </table>
          </div>
        </Panel>
      )}
    </div>
    </>
  );
}

function Plans({ plans, onStart }) {
  const remove = useRemove('workout-plans');
  const [editing, setEditing] = useState(null);
  return (
    <Panel title="Plans" icon={ClipboardList} action={<Button onClick={() => setEditing({ name: '', items: [{ exercise: '', sets: 3, reps: 8 }] })}><Plus />Plan</Button>}>
      {!plans.length && <Empty>Build a plan once, then start a workout from it with one click.</Empty>}
      <ul className="rows">
        {plans.map((p) => (
          <li key={p.id} className="line">
            <span><b>{p.name}</b><small>{p.items.map((i) => `${i.exercise} ${i.sets}×${i.reps}`).join(', ')}</small></span>
            <span className="row-actions">
              <IconButton icon={Pencil} label={`Edit: ${p.name}`} onClick={() => setEditing(p)} />
              <IconButton icon={Trash2} label={`Delete: ${p.name}`} onClick={() => remove.mutate({ item: p })} />
            </span>
            <Button onClick={() => onStart(p)}><Play />Start</Button>
          </li>
        ))}
      </ul>
      {editing && <Modal wide title={editing.id ? 'Plan' : 'New plan'} onClose={() => setEditing(null)}><PlanForm plan={editing} onDone={() => setEditing(null)} /></Modal>}
    </Panel>
  );
}

function PlanForm({ plan, onDone }) {
  const save = useSave('workout-plans');
  const [name, setName] = useState(plan.name);
  const [items, setItems] = useState(plan.items);
  const update = (index, changes) => setItems(items.map((x, i) => (i === index ? { ...x, ...changes } : x)));
  const submit = (e) => {
    e.preventDefault();
    const clean = items.filter((i) => i.exercise.trim()).map((i) => ({ exercise: i.exercise.trim(), sets: num(i.sets), reps: num(i.reps) }));
    save.mutate({ id: plan.id, name: name.trim(), items: clean }, { onSuccess: () => { toast('Saved'); onDone(); } });
  };
  return (
    <form className="form" onSubmit={submit}>
      <Field wide label="Name" placeholder="For example: Push" required maxLength={255} data-first value={name} onChange={(e) => setName(e.target.value)} />
      <div className="wide plan-items">
        {items.map((item, i) => (
          <div key={i} className="plan-item">
            <Field label="Exercise" list="plan-exercises" maxLength={255} autoComplete="off" value={item.exercise} onChange={(e) => update(i, { exercise: e.target.value })} />
            <NumberField label="Sets" required pattern="[1-9][0-9]?" value={item.sets} onChange={(e) => update(i, { sets: e.target.value })} />
            <NumberField label="Reps" required pattern="[1-9][0-9]?" value={item.reps} onChange={(e) => update(i, { reps: e.target.value })} />
            <IconButton icon={X} label={`Delete exercise ${i + 1}`} onClick={() => setItems(items.filter((_, x) => x !== i))} />
          </div>
        ))}
        <datalist id="plan-exercises">{EXERCISES.map((e) => <option key={e.label} value={e.label} />)}</datalist>
        <Button quiet onClick={() => setItems([...items, { exercise: '', sets: 3, reps: 8 }])}><Plus />Add exercise</Button>
      </div>
      <FormActions onCancel={onDone} busy={save.isPending} />
    </form>
  );
}
