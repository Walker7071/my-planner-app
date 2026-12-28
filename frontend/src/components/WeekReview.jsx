import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarCheck, Check, Flame, Heart, Timer, Trophy } from 'lucide-react';
import { useList } from '../lib/api';
import { MOODS, TIME_OFF } from '../lib/catalog';
import { formatDay, timeOf, today, weekStart, addDays } from '../lib/dates';
import { bestText } from '../lib/fitness';
import { fmt, hours, round, signed } from '../lib/format';
import { ACTIVITY_ICONS, MODULES, activityTone } from '../lib/modules';
import { weekAhead, weekFigures, weekRecords } from '../lib/review';
import { resultOf, whenOf } from '../lib/training';
import { useClashes } from '../lib/useClashes';
import { useDayLists } from '../lib/useTraining';
import { Chart } from './charts';
import Clashes from './Clashes';
import { Empty, Panel, Stat, Stats, Tile } from './ui';

const DAY = { weekday: 'short' };
const DATE = { weekday: 'short', day: 'numeric', month: 'short' };

/** One week looked back on: the plan against what was done, the figures next to the week before, and what comes after it. */
export default function WeekReview({ monday }) {
  const dayLists = useDayLists();
  const [habits, focus, days, body] = [useList('habits'), useList('focus'), useList('days'), useList('body')];
  const lists = useMemo(() => ({ ...dayLists, habits, focus, days, body }), [dayLists, habits, focus, days, body]);
  const week = weekFigures(monday, lists);
  const before = weekFigures(addDays(monday, -7), lists);
  const { lifts, distances } = weekRecords(monday, lists);
  const running = monday === weekStart(today());

  const change = (now, then, unit, digits = 1) => {
    const by = round(now - then, digits);
    return by ? `${signed(by, digits)}${unit} on the week before` : 'As the week before';
  };
  // A week that is still going on is not measured against a whole one.
  const versus = (now, then, unit, digits) => (running ? `${fmt(then, digits ?? 1)}${unit} the week before` : change(now, then, unit, digits));

  return (
    <>
      <Stats className="seven">
        <Stat icon={CalendarCheck} tone="red" label="Training plan" value={week.plan.length ? `${week.done}/${week.plan.length}` : '–'} note={week.skipped.length ? `${week.skipped.length} skipped` : week.plan.length > 0 && week.done === week.plan.length ? 'All done' : null} />
        <Stat icon={MODULES.run.icon} tone="green" label="Distance run" value={fmt(week.km, 1)} unit="km" note={before.km > 0 && versus(week.km, before.km, ' km')} />
        <Stat icon={MODULES.gym.icon} tone="orange" label="Weight lifted" value={fmt(week.lifted / 1000, 1)} unit="t" note={before.lifted > 0 && versus(week.lifted / 1000, before.lifted / 1000, ' t')} />
        <Stat icon={MODULES.body.icon} tone="cyan" label="Average weight" value={week.weight === null ? '–' : week.weight.toFixed(1)} unit="kg" note={week.weight !== null && before.weight !== null && change(week.weight, before.weight, ' kg')} />
        <Stat icon={Timer} tone="indigo" label="Focus" value={hours(week.focusMin * 60)} unit="h" note={before.focusMin > 0 && running && `${hours(before.focusMin * 60)} h the week before`} />
        <Stat icon={MODULES.plan.icon} tone="blue" label="Tasks done" value={week.tasks} note={before.tasks > 0 && versus(week.tasks, before.tasks, '', 0)} />
        <Stat icon={MODULES.mind.icon} tone="pink" label="Habit targets" value={week.habits === null ? '–' : Math.round(week.habits * 100)} unit={week.habits === null ? '' : '%'} note={week.habits !== null && before.habits !== null && versus(week.habits * 100, before.habits * 100, '%', 0)} />
      </Stats>
      <div className="thirds review grow">
        <PlanList week={week} settings={lists.settings} />
        <div className="stack">
          <Chart title="Training, minutes a day" icon={Flame} tone="red" data={week.minutes.map((d) => ({ label: formatDay(d.day, DAY), gym: d.gym, run: d.run, other: d.other }))} format={(v) => fmt(v)}
            series={[{ key: 'gym', name: 'Gym', tone: 'orange' }, { key: 'other', name: 'Other', tone: 'blue' }, { key: 'run', name: 'Running', tone: 'green' }]} empty="No training in this week." />
          <Panel title="Best ever" icon={Trophy} tone="yellow">
            {!lifts.length && !distances.length && <Empty>No new records in this week.</Empty>}
            <ul className="rows">
              {distances.map((d) => <li key={d.type} className="line"><Tile icon={ACTIVITY_ICONS[d.type]} tone={activityTone(d.type)} /><span><b>Longest {{ RUN: 'run', BIKE: 'ride', WALK: 'walk', SWIM: 'swim' }[d.type]}</b><small>before: {fmt(d.before, 1)} km</small></span><span className="line-end">{fmt(d.km, 1)} km</span></li>)}
              {lifts.map((r) => <li key={r.exercise} className="line"><Tile icon={MODULES.gym.icon} tone="orange" /><span><b>{r.exercise}</b><small>before: {bestText(r.before)}</small></span><span className="line-end">{bestText(r)}</span></li>)}
            </ul>
          </Panel>
          {week.moods.some((m) => m.mood) && (
            <Panel title="How the days were" icon={Heart} tone="red">
              <ol className="mood-week">{week.moods.map(({ day, mood }) => {
                const { label = 'Not written down', tone } = MOODS.find((x) => x.id === mood) ?? {};
                return <li key={day} data-tone={tone} style={{ '--level': mood ?? 0 }} title={label}><i /><small>{formatDay(day, DAY)}<span className="sr-only">: {label}</span></small></li>;
              })}</ol>
            </Panel>
          )}
        </div>
        <Ahead monday={monday} lists={lists} />
      </div>
    </>
  );
}

const WORDS = { missed: 'Missed', today: 'Today', ahead: 'Still ahead' };

function PlanList({ week, settings }) {
  const rows = [...week.plan, ...week.skipped].sort((a, b) => a.day.localeCompare(b.day));
  return (
    <Panel title="Plan and what was done" icon={CalendarCheck} tone="orange" action={<Link to="/training">Plan</Link>}>
      {!rows.length && <Empty>No training was planned for this week.</Empty>}
      <ul className="rows">
        {rows.map((e) => (
          <li key={e.key} className={`line review-${e.state}`}>
            <Tile icon={ACTIVITY_ICONS[e.type]} tone={activityTone(e.type)} />
            <span><b>{e.title}</b><small>{[formatDay(e.day, DAY), whenOf(e), e.distanceKm && `${fmt(e.distanceKm, 1)} km planned`].filter(Boolean).join(', ')}</small></span>
            <span className="line-end">{e.record ? <span className="result"><Check aria-label="Done" />{resultOf(e.record, settings)}</span> : <small>{e.state === 'skipped' ? TIME_OFF.find((k) => k.id === e.off?.kind)?.label ?? 'Skipped' : WORDS[e.state]}</small>}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Ahead({ monday, lists }) {
  const next = weekAhead(monday, lists);
  const clashes = useClashes(next.days);
  const { gym, other, km } = next;
  const training = [gym && `${gym} in the gym`, other && `${other} other${km ? `, ${fmt(km, 1)} km` : ''}`].filter(Boolean).join(', ');
  const nothing = !next.exams.length && !next.tasks.length && !next.late.length && !training && !next.classMin;
  return (
    <Panel title={`Next: ${formatDay(next.days[0])} – ${formatDay(next.days[6])}`} icon={ArrowRight} tone="blue" action={<Link to={`/calendar?day=${next.days[0]}`}>Calendar</Link>}>
      {nothing && <Empty>Nothing is planned yet.</Empty>}
      <Clashes clashes={clashes} />
      <ul className="rows">
        {training && <li className="line"><Tile icon={Flame} tone="orange" /><span><b>Training</b><small>{training}</small></span><span className="line-end">{gym + other}</span></li>}
        {next.classMin > 0 && <li className="line"><Tile icon={MODULES.study.icon} tone="purple" /><span><b>Classes</b></span><span className="line-end">{hours(next.classMin * 60)} h</span></li>}
        {next.exams.map((e) => <li key={`e${e.id}`} className="line"><Tile icon={MODULES.study.icon} tone="purple" /><span><b>{e.title}</b><small>{[formatDay(e.startsAt, DATE), timeOf(e.startsAt), e.room].filter(Boolean).join(', ')}</small></span></li>)}
        {next.tasks.map((t) => <li key={t.id} className="line"><Tile icon={MODULES.plan.icon} tone="blue" /><span><b>{t.title}</b><small>{[formatDay(t.dueDate, DATE), timeOf(t.dueDate)].filter(Boolean).join(', ')}</small></span></li>)}
        {next.late.map((t) => <li key={t.id} className="line"><Tile icon={MODULES.plan.icon} tone="red" /><span><b>{t.title}</b><small>Not done yet, due {formatDay(t.dueDate, DATE)}</small></span></li>)}
      </ul>
    </Panel>
  );
}
