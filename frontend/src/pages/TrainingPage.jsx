import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarCheck, Check, ChevronLeft, ChevronRight, Dumbbell, Map as MapIcon, Pencil, Play, Plus, Trash2, TreePalm, TriangleAlert, X } from 'lucide-react';
import Clashes from '../components/Clashes';
import ExerciseSettings from '../components/ExerciseSettings';
import GymLog from '../components/GymLog';
import TimeOffForm from '../components/TimeOffForm';
import { PlanForm, SessionForm } from '../components/trainingForms';
import { Button, Empty, IconButton, Modal, PageHead, Panel, Segmented } from '../components/ui';
import WorkoutEditor from '../components/WorkoutEditor';
import { useList, useRemove, useSettings } from '../lib/api';
import { TIME_OFF } from '../lib/catalog';
import { daysAhead } from '../lib/clashes';
import { addDays, formatDay, today, weekDays, weekStart } from '../lib/dates';
import { fmt } from '../lib/format';
import { ACTIVITY_ICONS, activityTone } from '../lib/modules';
import { lastSets, nextWeight } from '../lib/progress';
import { nextSession, planOf, planSize, planWeek, resultOf, runLink, skippedIn, startLink, timeOffOn, whenOf } from '../lib/training';
import { useClashes } from '../lib/useClashes';
import { useBringBack, useDiscard } from '../lib/useDiscard';
import { useTrainingLists, useWeekPlan } from '../lib/useTraining';
import { asksForWorkout, draftFor, loadDraft } from '../lib/workoutDraft';

const CLASH_WEEKS = 4;
const VIEWS = [{ id: 'plan', label: 'Plan' }, { id: 'log', label: 'Gym progress' }];

/** The plan of the week with the gym workouts, what came out of them, and the workout in progress. */
export default function TrainingPage() {
  const [params, setParams] = useSearchParams();
  const workouts = useList('workouts');
  const view = params.get('view') === 'log' ? 'log' : 'plan';
  const show = (id) => setParams(id === 'log' ? { view: id } : {}, { replace: true });
  if (asksForWorkout(params)) return <Workout params={params} onDone={() => show(view)} />;

  const draft = loadDraft(workouts);
  const busy = draft !== null;
  const tabs = <Segmented label="View" value={view} onChange={show} options={VIEWS} />;
  const link = (what) => (view === 'log' ? `/training?view=log&${what}` : `/training?${what}`);
  const resume = busy && <Link className="btn primary" to={link('workout=1')}><Play />{draft.id ? 'Continue editing' : 'Continue workout'}{draft.date !== today() && `, ${formatDay(draft.date)}`}</Link>;
  if (view === 'plan') return <Plan tabs={tabs} busy={busy} resume={resume} />;
  return <GymLog busy={busy} head={<PageHead title="Training">{tabs}{resume || <Link className="btn primary" to={link('new=1')}><Play />Start workout</Link>}</PageHead>} />;
}

/** A workout in progress comes before anything else that was asked for, so that it is never lost. */
function Workout({ params, onDone }) {
  const [plans, workouts, settings] = [useList('workout-plans'), useList('workouts'), useSettings()];
  const [draft] = useState(() => loadDraft(workouts) ?? draftFor(params, plans, workouts, settings));
  return <div className="page"><PageHead title="Training" /><WorkoutEditor initial={draft} onDone={onDone} /></div>;
}

function Plan({ tabs, busy, resume }) {
  const lists = useTrainingLists();
  const plans = useList('workout-plans');
  // A plan that starts next week opens on that week instead of an empty one.
  const [day, setDay] = useState(() => (planWeek(today(), lists).length ? today() : nextSession(null, lists)?.day ?? today()));
  const [form, setForm] = useState(null);
  const close = () => setForm(null);
  const days = weekDays(day);
  const [ahead] = useState(() => daysAhead(CLASH_WEEKS));
  const clashes = useClashes(ahead);

  return (
    <div className="page">
      <PageHead title="Training">
        {tabs}
        <Button onClick={() => setDay(today())} disabled={weekStart(day) === weekStart(today())}>This week</Button>
        <IconButton icon={ChevronLeft} label="Previous week" onClick={() => setDay(addDays(day, -7))} />
        <IconButton icon={ChevronRight} label="Next week" onClick={() => setDay(addDays(day, 7))} />
        <Button onClick={() => setForm({ off: {} })}><TreePalm />Time off</Button>
        <Button onClick={() => setForm({ plan: {} })}><Plus />Gym plan</Button>
        <Button primary={!busy} onClick={() => setForm({ session: {} })}><Plus />Training day</Button>
        {resume}
      </PageHead>
      <Week days={days} any={lists.sessions.length > 0} busy={busy} onOpen={(session) => setForm({ session })} onOff={(off) => setForm({ off })} />
      {clashes.length > 0 && <Panel title={`Clashes in the next ${CLASH_WEEKS} weeks`} icon={TriangleAlert} tone="red" action={<span className="count">{clashes.length}</span>}><Clashes clashes={clashes} /></Panel>}
      <div className="plans grow">
        {plans.map((p) => <PlanCard key={p.id} plan={p} busy={busy} onEdit={() => setForm({ plan: p })} />)}
        {!plans.length && <Panel title="Gym plans" icon={Dumbbell}><Empty action={<Button onClick={() => setForm({ plan: {} })}><Plus />Gym plan</Button>}>Write down a workout with its sets, reps, tempo and rest. Then give it a day of the week above.</Empty></Panel>}
      </div>
      {form?.session && <Modal title={form.session.id ? 'Training day' : 'New training day'} onClose={close}><SessionForm session={form.session.id ? form.session : undefined} weekday={form.session.weekday} onDone={close} /></Modal>}
      {form?.off && <Modal title={form.off.id ? 'Time off' : 'New time off'} onClose={close}><TimeOffForm off={form.off.id ? form.off : undefined} onDone={close} /></Modal>}
      {form?.plan && <Modal wide title={form.plan.id ? 'Gym plan' : 'New gym plan'} onClose={close}><PlanForm plan={form.plan.id ? form.plan : undefined} onDone={close} /></Modal>}
    </div>
  );
}

function Week({ days, any, busy, onOpen, onOff }) {
  const [sessions, timeOff] = [useList('training-sessions'), useList('time-off')];
  const entries = useWeekPlan(days[0]);
  const skipped = skippedIn(days[0], sessions, timeOff);
  const done = entries.filter((e) => e.state === 'done').length;
  const range = `${formatDay(days[0])} – ${formatDay(days[6])}`;
  return (
    <Panel title={range} icon={CalendarCheck} action={entries.length > 0 && <span className="count">{done} of {entries.length} done</span>}>
      {!any && <Empty>Add the days you train on. They repeat every week and appear in the calendar and on Today.</Empty>}
      <div className="plan-week">
        {days.map((d, i) => {
          const mine = [...entries, ...skipped].filter((e) => e.day === d);
          const off = timeOffOn(d, timeOff);
          return (
            <section key={d} className={d === today() ? 'plan-day today' : 'plan-day'} aria-label={formatDay(d, { weekday: 'long', day: 'numeric', month: 'long' })}>
              <h3 className="week-date"><b>{Number(d.slice(8))}</b><small>{formatDay(d, { weekday: 'long' })}</small></h3>
              {off && <button type="button" className="event off" data-tone="yellow" onClick={() => onOff(off)}><TreePalm aria-hidden="true" /><span>{offLabel(off)}</span></button>}
              {mine.map((e) => <Session key={e.key} entry={e} busy={busy} onOpen={() => onOpen(sessions.find((s) => s.id === e.id))} />)}
              {!mine.length && !off && <button type="button" className="rest" aria-label={`Plan training on ${formatDay(d, { weekday: 'long' })}`} onClick={() => onOpen({ weekday: i + 1 })}>{entries.length ? 'Rest' : <Plus aria-hidden="true" />}</button>}
            </section>
          );
        })}
      </div>
    </Panel>
  );
}

const offLabel = (off) => TIME_OFF.find((k) => k.id === off.kind).label;

function Session({ entry, busy, onOpen }) {
  const discard = useDiscard();
  const bringBack = useBringBack();
  const plan = planOf(entry, useList('workout-plans'));
  const settings = useSettings();
  const Icon = ACTIVITY_ICONS[entry.type];
  const { state, record } = entry;
  const details = [whenOf(entry), entry.day !== entry.date && `from ${formatDay(entry.date, { weekday: 'short' })}`, entry.distanceKm && `${fmt(entry.distanceKm, 1)} km`].filter(Boolean).join(', ');
  return (
    <article className={`session ${state}`} data-tone={activityTone(entry.type)}>
      <button type="button" className="session-open" onClick={onOpen}><Icon aria-hidden="true" /><b>{entry.title}</b></button>
      {['today', 'ahead', 'missed'].includes(state) && <IconButton className="session-skip" icon={X} label={`Skip this week: ${entry.title}`} onClick={() => discard({ kind: 'session', item: entry, day: entry.day, title: entry.title })} />}
      {details && <small>{details}</small>}
      {state === 'skipped' && <>{!entry.off && <small>Skipped this week</small>}<Button onClick={() => bringBack(entry)}>Bring back</Button></>}
      {state === 'done' && <small className="result"><Check aria-hidden="true" />{resultOf(record, settings)}{record.day !== entry.day && `, ${formatDay(record.day, { weekday: 'short' })}`}</small>}
      {state === 'done' && !busy && record.activity?.stravaId && <Link className="btn" to={runLink(record.activity)}><MapIcon />Route</Link>}
      {state === 'done' && !busy && record.workout && <Link className="btn" to={`/training?edit=${record.workout.id}`}><Pencil />Edit</Link>}
      {state === 'missed' && <small>Missed</small>}
      {!['done', 'skipped'].includes(state) && plan && <small>{planSize(plan)}</small>}
      {entry.note && state !== 'skipped' && <small className="session-note">{entry.note}</small>}
      {state === 'today' && !busy && entry.type === 'STRENGTH' && <Link className="btn" to={startLink(entry)}><Play />Start</Link>}
    </article>
  );
}

const EXTRAS = [
  { key: 'tempo', label: 'Tempo', show: (i) => i.tempo },
  { key: 'rir', label: 'RIR', show: (i) => i.rir },
  { key: 'restMin', label: 'Rest', show: (i) => i.restMin && `${fmt(i.restMin, 1)} min` },
];

function PlanCard({ plan, busy, onEdit }) {
  const remove = useRemove('workout-plans');
  const workouts = useList('workouts');
  const settings = useSettings();
  const [open, setOpen] = useState(null);
  const last = lastSets(workouts, today());
  const next = { key: 'next', label: 'Next', show: (i) => {
    const weight = nextWeight(last.get(i.exercise), i, settings)?.weight;
    return weight ? <button type="button" title="How this weight goes up" onClick={() => setOpen(i.exercise)}>{fmt(weight, 2)} kg</button> : null;
  } };
  const extras = [...EXTRAS, next].filter((c) => plan.items.some(c.show));
  return (
    <Panel title={plan.name} icon={Dumbbell} action={(
      <>
        <span className="row-actions">
          <IconButton icon={Pencil} label={`Edit: ${plan.name}`} onClick={onEdit} />
          <IconButton icon={Trash2} label={`Delete: ${plan.name}`} onClick={() => remove.mutate({ item: plan })} />
        </span>
        {!busy && <Link className="btn" to={startLink({ title: plan.name, day: today() })}><Play />Start</Link>}
      </>
    )}>
      <div className="table-wrap">
        <table className="plan-table">
          <thead><tr><th>Exercise</th><th>Sets</th><th>Reps</th>{extras.map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead>
          <tbody>
            {plan.items.map((i, n) => <tr key={n}><th scope="row">{i.exercise}</th><td>{i.sets}</td><td className={i.reps.length > 7 ? 'long' : undefined}>{i.reps}</td>{extras.map((c) => <td key={c.key} className={c.key === 'next' ? 'next-weight' : undefined}>{c.show(i) || '–'}</td>)}</tr>)}
          </tbody>
        </table>
      </div>
      <p className="muted small">{planSize(plan)}</p>
      {open && <ExerciseSettings exercise={open} set={last.get(open)?.at(-1)} onClose={() => setOpen(null)} />}
    </Panel>
  );
}
