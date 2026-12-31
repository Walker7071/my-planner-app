import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarDays, CalendarRange, ChartColumn, Gauge, List, Plus, Route, Sparkles, Target, Timer, Trophy } from 'lucide-react';
import { Chart } from '../components/charts';
import { ActivityForm } from '../components/forms';
import NextSession from '../components/NextSession';
import RunView from '../components/RunView';
import { Button, Empty, Meter, Modal, PageHead, Panel, RowActions, Stat, Stats, Tile } from '../components/ui';
import { useList, useRemove, useSettings } from '../lib/api';
import { ACTIVITY_TYPES } from '../lib/catalog';
import { addDays, formatDay, formatPast, lastWeeks, today, weekStart } from '../lib/dates';
import { bestTimes, racePredictions } from '../lib/fitness';
import { clock, fmt, sum } from '../lib/format';
import { runLink } from '../lib/training';

const dayOf = (a) => a.startTime.slice(0, 10);
const paceOf = (a) => a.durationS / (a.distanceM / 1000);

/** All activities, or the one in the address. */
export default function RunPage() {
  const id = Number(useSearchParams()[0].get('run'));
  const run = useList('activities').find((a) => a.id === id && a.stravaId);
  return run ? <RunView key={id} run={run} /> : <Runs />;
}

function Runs() {
  const activities = useList('activities');
  const goals = useSettings();
  const remove = useRemove('activities');
  const [type, setType] = useState('RUN');
  const [limit, setLimit] = useState(15);
  const [editing, setEditing] = useState(null);

  const runs = useMemo(() => activities.filter((a) => a.type === 'RUN' && a.distanceM > 0 && a.durationS > 0).sort((a, b) => a.startTime.localeCompare(b.startTime)), [activities]);
  const list = activities.filter((a) => !type || a.type === type).sort((a, b) => b.startTime.localeCompare(a.startTime));
  const since = (day) => runs.filter((r) => dayOf(r) >= day);
  const km = (rows) => sum(rows, (r) => r.distanceM) / 1000;
  const week = since(weekStart(today()));
  const month = since(addDays(today(), -29));
  const left = Number(goals.weekKmGoal) - km(week);
  const weekly = lastWeeks(12).map((monday) => ({ label: formatDay(monday), value: km(runs.filter((r) => weekStart(dayOf(r)) === monday)) }));
  const recent = since(addDays(today(), -180)).filter((r) => r.distanceM >= 2000);
  const predictions = racePredictions(since(addDays(today(), -90)));
  const label = (a) => ACTIVITY_TYPES.find((x) => x.id === a.type)?.label;
  const erase = (a) => remove.mutate({ item: a });

  return (
    <div className="page fit">
      <PageHead title="Running"><Button primary onClick={() => setEditing({})}><Plus />Activity</Button></PageHead>
      {!activities.length && (
        <Panel><Empty action={<Link className="btn" to="/settings">Connect Strava</Link>}>Enter your first run by hand or import your history from Strava.</Empty></Panel>
      )}
      <Stats>
          <Stat icon={CalendarRange} label="This week" value={fmt(km(week), 1)} unit="km" />
          <NextSession type="RUN" label="Next run" />
          <Stat icon={CalendarDays} label="30 days" value={fmt(km(month), 1)} unit="km" note={`Runs: ${month.length}`} />
          <Stat icon={Gauge} label="Pace, 30 days" value={month.length ? clock(sum(month, (r) => r.durationS) / km(month)) : '–'} unit="/km" />
          <Stat icon={Route} label="Longest run" value={runs.length ? fmt(Math.max(...runs.map((r) => r.distanceM)) / 1000, 1) : '–'} unit="km" />
          {goals.weekKmGoal && (
            <div className="stat"><span className="stat-label"><Tile icon={Target} />Weekly goal</span>
              <Meter label={left > 0 ? `${fmt(left, 1)} km to go` : 'Done'} value={km(week)} text={fmt(km(week), 1)} goal={Number(goals.weekKmGoal)} unit="km" /></div>
          )}
      </Stats>
      <div className="run grow">
        <Chart title="Kilometres per week" icon={ChartColumn} data={weekly} series={[{ key: 'value', name: 'km' }]} goal={goals.weekKmGoal ? { value: Number(goals.weekKmGoal), name: 'Goal' } : null} />
        <Chart title="Pace of runs, 180 days" icon={Timer} kind="line" format={clock} data={recent.map((r) => ({ day: dayOf(r), label: formatDay(dayOf(r)), value: Math.round(paceOf(r)), km: r.distanceM / 1000 }))}
          titleOf={(r) => `${r.label}, ${fmt(r.km, 1)} km`} steps={[5, 10, 15, 30, 60, 120, 300, 600]} series={[{ key: 'value', name: 'min/km' }]} />
        <Panel title="Best times" icon={Trophy}>
          <div className="table-wrap"><table>
            <tbody>{bestTimes(runs).map((r) => <tr key={r.km}><th scope="row">{r.label}</th><td>{r.best ? clock(r.best.seconds) : '–'}</td><td className="muted">{r.best && formatPast(r.best.date)}</td></tr>)}</tbody>
          </table></div>
          <p className="muted small">Based on the average pace of runs at least this long.</p>
        </Panel>
        <Panel title="What you could run" icon={Sparkles}>
          {predictions ? (
            <>
              <div className="table-wrap"><table>
                <tbody>{predictions.times.map((r) => <tr key={r.km}><th scope="row">{r.label}</th><td>{clock(r.seconds)}</td><td className="muted">{clock(r.seconds / r.km)} /km</td></tr>)}</tbody>
              </table></div>
              <p className="muted small">Predicted from the run: {formatDay(dayOf(predictions.base))}, {fmt(predictions.base.distanceM / 1000, 1)} km, {clock(predictions.base.durationS)}.</p>
            </>
          ) : <Empty>A prediction appears after a run of at least 3 km in the last 90 days.</Empty>}
        </Panel>
        <Panel title="Activities" icon={List} className="activities-panel" action={
        <select aria-label="Type" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All</option>{ACTIVITY_TYPES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
        </select>}>
        {!list.length ? <Empty>No activities of this type.</Empty> : (
          <div className="table-wrap"><table className="activities">
            <thead><tr><th>Day</th><th>Name</th><th>Distance</th><th>Time</th><th>Pace</th><th>Heart rate</th><th>Source</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {list.slice(0, limit).map((a) => (
                <tr key={a.id}>
                  <td>{formatPast(dayOf(a))}</td>
                  <td className="grow">{a.stravaId ? <Link to={runLink(a)} title="Map, kilometres and charts">{a.name || label(a)}</Link> : a.name || label(a)}</td>
                  <td>{a.distanceM ? `${fmt(a.distanceM / 1000, 2)} km` : '–'}</td>
                  <td>{clock(a.durationS)}</td>
                  <td>{a.distanceM ? (a.type === 'BIKE' ? `${fmt((a.distanceM / a.durationS) * 3.6, 1)} km/h` : `${clock(paceOf(a))} /km`) : '–'}</td>
                  <td>{a.avgHr ? `${a.avgHr} bpm` : '–'}</td>
                  <td className="muted">{a.stravaId ? 'Strava' : 'Manual'}</td>
                  <td><RowActions name={a.name || label(a)} onEdit={() => setEditing(a)} onDelete={() => erase(a)} /></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
        {list.length > limit && <Button quiet onClick={() => setLimit(limit + 30)}>Show more</Button>}
        </Panel>
      </div>
      {editing && <Modal title={editing.id ? 'Activity' : 'New activity'} onClose={() => setEditing(null)}><ActivityForm activity={editing.id ? editing : undefined} onDone={() => setEditing(null)} /></Modal>}
    </div>
  );
}
