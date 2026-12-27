import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChartColumn, ChartSpline, Copy, Dumbbell, History, Pencil, PersonStanding, Trash2, Trophy, Weight } from 'lucide-react';
import { useList, useRemove, useSettings } from '../lib/api';
import { EXERCISES, MUSCLES } from '../lib/catalog';
import { addDays, formatDay, formatPast, lastWeeks, today, weekDays, weekStart } from '../lib/dates';
import { bestText, groupSets, holdOf, holdText, oneRepMax, records, setText, volume } from '../lib/fitness';
import { fmt, sum } from '../lib/format';
import { useWeekPlan } from '../lib/useTraining';
import { Chart, Rank } from './charts';
import NextSession from './NextSession';
import { Button, Empty, IconButton, Panel, Stat, Stats } from './ui';

/** What was lifted: the week in figures, every workout, and the progress of each exercise. `head` is the head of the page. */
export default function GymLog({ head, busy }) {
  const workouts = useList('workouts');
  const remove = useRemove('workouts');
  const [, setParams] = useSearchParams();
  const [limit, setLimit] = useState(8);
  const sorted = useMemo(() => [...workouts].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id), [workouts]);

  return (
    <div className="page fit">
      {head}
      <Summary workouts={workouts} />
      <div className="gym grow">
        <div className="stack">
          <Panel title="History" icon={History}>
            {!sorted.length && <Empty>Saved workouts will appear here.</Empty>}
            <ul className="rows">
              {sorted.slice(0, limit).map((w) => (
                <li key={w.id} className="workout">
                  <div className="panel-head">
                    <div><b>{w.name}</b><small className="muted">{[formatDay(w.date, { weekday: 'short', day: 'numeric', month: 'short' }), w.durationMin && `${w.durationMin} min`, `${fmt(volume(w.sets))} kg`].filter(Boolean).join(', ')}</small></div>
                    <span className="row-actions">
                      {!busy && <IconButton icon={Copy} label={`Repeat: ${w.name}`} onClick={() => setParams({ view: 'log', repeat: w.id })} />}
                      {!busy && <IconButton icon={Pencil} label={`Edit: ${w.name}`} onClick={() => setParams({ view: 'log', edit: w.id })} />}
                      <IconButton icon={Trash2} label={`Delete: ${w.name}`} onClick={() => remove.mutate({ item: w })} />
                    </span>
                  </div>
                  <ul className="set-list">{groupSets(w.sets).map((g, i) => <li key={i}><span>{g.exercise}</span><span className="muted">{g.sets.map(setText).join('  ')}</span></li>)}</ul>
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
  const plan = useWeekPlan(today());
  const goal = Number(goals.weekGymGoal) || plan.filter((e) => e.type === 'STRENGTH').length;
  const inWeek = workouts.filter((w) => week.includes(w.date));
  const month = workouts.filter((w) => w.date > addDays(today(), -30));
  const recorded = activities.filter((a) => a.type === 'STRENGTH' && week.includes(a.startTime.slice(0, 10)));
  return (
    <Stats>
        <Stat icon={Dumbbell} label="Workouts this week" value={inWeek.length} unit={goal ? `/ ${goal}` : ''} />
        <NextSession type="STRENGTH" label="Next workout" />
        <Stat icon={Weight} label="Volume this week" value={fmt(sum(inWeek, (w) => volume(w.sets)))} unit="kg" />
        <Stat icon={History} label="Workouts, 30 days" value={month.length} />
        {recorded.length > 0 && <Stat icon={Dumbbell} label="Strength on Strava this week" value={recorded.length} note={`${Math.round(sum(recorded, (a) => a.durationS) / 60)} min`} />}
    </Stats>
  );
}

/** What the curve of an exercise shows: strength, or without a weight how long it was held or how often repeated. */
const MEASURES = {
  weight: { title: 'Estimated 1RM', name: 'kg', of: (s) => oneRepMax(s.weight, s.reps) },
  hold: { title: 'Longest hold', name: 'Time', of: holdOf, format: holdText, steps: [5, 10, 15, 30, 60, 120, 300, 600, 1200] },
  reps: { title: 'Most reps in a set', name: 'Reps', of: (s) => s.reps, format: (v) => fmt(v), steps: [1, 2, 5, 10, 20, 50, 100, 200] },
};

function Progress({ workouts }) {
  const best = useMemo(() => records(workouts), [workouts]);
  const [chosen, setChosen] = useState('');
  const exercise = chosen || best[0]?.exercise;
  const record = best.find((r) => r.exercise === exercise);
  const measure = record?.seconds ? MEASURES.hold : record && !record.max ? MEASURES.reps : MEASURES.weight;
  const history = [...workouts].reverse()
    .map((w) => ({ day: w.date, label: formatDay(w.date), value: Math.max(0, ...w.sets.filter((s) => s.exercise === exercise).map(measure.of)) }))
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
      <Chart title={measure.title} icon={ChartSpline} action={pick} kind="line" data={history} format={measure.format} steps={measure.steps} series={[{ key: 'value', name: measure.name }]} empty="Save a workout to see your progress." />
      <Chart title="Volume per week" icon={ChartColumn} data={weekly} format={(v) => fmt(v)} series={[{ key: 'value', name: 'kg' }]} />
    </div>
    <div className="stack">
      <Panel title="Sets per muscle group, 7 days" icon={PersonStanding}>{recent.length ? <Rank rows={perMuscle} /> : <Empty>No data for this period.</Empty>}</Panel>
      {best.length > 0 && (
        <Panel title="Records" icon={Trophy}>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Exercise</th><th>Best set</th><th>1RM</th><th>Day</th></tr></thead>
              <tbody>{best.slice(0, 12).map((r) => <tr key={r.exercise}><td>{r.exercise}</td><td>{r.weight && !r.seconds ? `${fmt(r.weight, 2)} kg × ${r.reps}` : bestText(r)}</td><td>{r.max ? fmt(r.max) : '–'}</td><td>{formatPast(r.date)}</td></tr>)}</tbody>
            </table>
          </div>
        </Panel>
      )}
    </div>
    </>
  );
}
