import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Flame, Timer } from 'lucide-react';
import { Chart } from '../components/charts';
import { Button, IconButton, PageHead, Panel, Segmented, Stat, Stats } from '../components/ui';
import WeekReview from '../components/WeekReview';
import { useList, useSettings, useWeights } from '../lib/api';
import { addDays, formatDay, lastWeeks, today, weekStart } from '../lib/dates';
import { weightTrend } from '../lib/fitness';
import { fmt, hours, signed, sum } from '../lib/format';
import { MODULES } from '../lib/modules';
import { trainingMinutes } from '../lib/review';
import { useVolume } from '../lib/useTraining';

const VIEWS = [{ id: 'trends', label: 'Trends' }, { id: 'week', label: 'Week in review' }];

/** Long periods in charts, or one week looked back on. */
export default function StatsPage() {
  const [params, setParams] = useSearchParams();
  const week = params.get('view') === 'week';
  const day = /^\d{4}-\d\d-\d\d$/.test(params.get('day')) ? params.get('day') : today();
  const show = (next) => setParams(next === null ? {} : { view: 'week', ...(weekStart(next) !== weekStart(today()) && { day: weekStart(next) }) }, { replace: true });
  const tabs = <Segmented label="View" value={week ? 'week' : 'trends'} onChange={(id) => show(id === 'week' ? today() : null)} options={VIEWS} />;
  if (!week) return <Trends tabs={tabs} />;
  const monday = weekStart(day);
  return (
    <div className="page fit">
      <PageHead title={`${formatDay(monday)} – ${formatDay(addDays(monday, 6), { day: 'numeric', month: 'short', year: 'numeric' })}`}>
        {tabs}
        <Button onClick={() => show(today())} disabled={monday === weekStart(today())}>This week</Button>
        <IconButton icon={ChevronLeft} label="Previous week" onClick={() => show(addDays(monday, -7))} />
        <IconButton icon={ChevronRight} label="Next week" disabled={monday >= weekStart(today())} onClick={() => show(addDays(monday, 7))} />
      </PageHead>
      <WeekReview monday={monday} />
    </div>
  );
}

function Trends({ tabs }) {
  const [weeks, setWeeks] = useState(12);
  const goals = useSettings();
  const volume = useVolume();
  const [tasks, workouts, activities, focus, habits] = [useList('tasks'), useList('workouts'), useList('activities'), useList('focus'), useList('habits')];
  const training = trainingMinutes(workouts, activities);
  const trend = weightTrend(useWeights());

  const mondays = lastWeeks(weeks);
  const inRange = (day) => day >= mondays[0] && day <= today();
  const runs = activities.filter((a) => a.type === 'RUN' && inRange(a.startTime.slice(0, 10)));
  const lifts = workouts.filter((w) => inRange(w.date));
  const finished = tasks.filter((x) => x.completedAt && inRange(x.completedAt.slice(0, 10)));
  const sessions = focus.filter((s) => inRange(s.finishedAt.slice(0, 10)));
  const activeDays = [...training].filter(([d, v]) => inRange(d) && v.total > 0);
  const weight = trend.filter((r) => inRange(r.date));

  const perWeek = (pick) => mondays.map((monday) => ({ label: formatDay(monday), ...pick((day) => weekStart(day) === monday) }));
  const minutes = (inWeek, key) => sum(activeDays.filter(([d]) => inWeek(d)), ([, v]) => v[key]) / 60;
  const value = (list, dayOf, pick) => perWeek((inWeek) => ({ value: sum(list.filter((x) => inWeek(dayOf(x).slice(0, 10))), pick) }));

  return (
    <div className="page">
      <PageHead title="Statistics">
        {tabs}
        <Segmented label="Period" value={weeks} onChange={setWeeks} options={[{ id: 4, label: '4 weeks' }, { id: 12, label: '12 weeks' }, { id: 26, label: 'Half a year' }, { id: 52, label: 'Year' }]} />
      </PageHead>
      <Stats className="seven">
        <Stat icon={Flame} tone="red" label="Training time" value={hours(sum(activeDays, ([, v]) => v.total) * 60)} unit="h" note={`Days with training: ${activeDays.length}`} />
        <Stat icon={MODULES.run.icon} tone="green" label="Distance run" value={fmt(sum(runs, (r) => r.distanceM) / 1000)} unit="km" note={`Runs: ${runs.length}`} />
        <Stat icon={MODULES.gym.icon} tone="orange" label="Weight lifted" value={fmt(sum(lifts, (w) => volume(w.sets)) / 1000, 1)} unit="t" note={`Workouts: ${lifts.length}`} />
        <Stat icon={MODULES.body.icon} tone="cyan" label="Body weight" value={weight.length ? weight.at(-1).trend.toFixed(1) : '–'} unit="kg" note={weight.length > 1 && `${signed(weight.at(-1).trend - weight[0].trend)} kg in this period`} />
        <Stat icon={Timer} tone="indigo" label="Focus" value={hours(sum(sessions, (s) => s.minutes) * 60)} unit="h" note={`Sessions: ${sessions.length}`} />
        <Stat icon={MODULES.plan.icon} tone="blue" label="Tasks done" value={finished.length} />
        <Stat icon={MODULES.mind.icon} tone="pink" label="Habits ticked" value={sum(habits, (h) => h.days.filter(inRange).length)} />
      </Stats>
      <YearMap training={training} />
      <div className="thirds grow">
        <Chart title="Training, hours a week" icon={Flame} tone="red" data={perWeek((w) => ({ gym: minutes(w, 'gym'), run: minutes(w, 'run'), other: minutes(w, 'other') }))}
          series={[{ key: 'gym', name: 'Gym', tone: 'orange' }, { key: 'other', name: 'Other', tone: 'blue' }, { key: 'run', name: 'Running', tone: 'green' }]} />
        <Chart title="Running, km a week" icon={MODULES.run.icon} tone="green" data={value(runs, (r) => r.startTime, (r) => r.distanceM / 1000)} series={[{ key: 'value', name: 'km' }]} goal={goals.weekKmGoal ? { value: Number(goals.weekKmGoal), name: 'Goal' } : null} />
        <Chart title="Lifting, tonnes a week" icon={MODULES.gym.icon} tone="orange" data={value(lifts, (w) => w.date, (w) => volume(w.sets) / 1000)} series={[{ key: 'value', name: 't' }]} />
        <Chart title="Body weight" icon={MODULES.body.icon} tone="cyan" kind="line" data={weight.map((r) => ({ day: r.date, label: formatDay(r.date), ...r }))} goal={goals.weightGoal ? { value: Number(goals.weightGoal), name: 'Goal' } : null}
          series={[{ key: 'trend', name: '7-day average' }, { key: 'weight', name: 'Measurement', dots: true }]} />
        <Chart title="Focus, hours a week" icon={Timer} tone="indigo" data={value(sessions, (s) => s.finishedAt, (s) => s.minutes / 60)} series={[{ key: 'value', name: 'h' }]} />
        <Chart title="Tasks done a week" icon={MODULES.plan.icon} tone="blue" data={value(finished, (x) => x.completedAt, () => 1)} format={(v) => fmt(v)} series={[{ key: 'value', name: 'tasks' }]} />
      </div>
    </div>
  );
}

/** The last year, one square per day; the brighter the square, the longer the training. */
function YearMap({ training }) {
  const mondays = lastWeeks(53);
  const level = (minutes) => (minutes <= 0 ? 0 : minutes < 30 ? 1 : minutes < 60 ? 2 : minutes < 90 ? 3 : 4);
  return (
    <Panel title="A year of training" icon={Flame} tone="red" action={<span className="map-legend muted">less{[0, 1, 2, 3, 4].map((l) => <i key={l} data-level={l} />)}more</span>}>
      <div className="table-wrap" ref={(el) => { if (el) el.scrollLeft = el.scrollWidth; }}>
        <div className="map">
          {mondays.map((monday, i) => (
            <div key={monday}>
              <span>{(i === 0 || monday.slice(5, 7) !== mondays[i - 1].slice(5, 7)) && i < 52 ? formatDay(monday, { month: 'short' }) : ''}</span>
              {Array.from({ length: 7 }, (_, d) => addDays(monday, d)).filter((d) => d <= today()).map((d) => {
                const minutes = Math.round(training.get(d)?.total ?? 0);
                return <i key={d} data-level={level(minutes)} title={`${formatDay(d, { day: 'numeric', month: 'long' })}: ${minutes} min`} />;
              })}
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
}
