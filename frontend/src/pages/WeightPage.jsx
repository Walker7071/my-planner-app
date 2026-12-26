import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarRange, ChartSpline, Plus, Scale } from 'lucide-react';
import { Chart } from '../components/charts';
import { WeightForm } from '../components/forms';
import { Button, Empty, Modal, PageHead, Panel, RowActions, Segmented } from '../components/ui';
import WeightLog from '../components/WeightLog';
import { useRemove, useSettings, useWeights } from '../lib/api';
import { addDays, formatDay, today } from '../lib/dates';
import { goalDate, weightByWeek, weightChange, weightPace, weightTrend } from '../lib/fitness';
import { fmt, signed } from '../lib/format';

const RANGES = [{ id: 30, label: '30 days' }, { id: 90, label: '90 days' }, { id: 365, label: 'Year' }, { id: 0, label: 'All' }];
const LONG = { weekday: 'long', day: 'numeric', month: 'long' };
const FULL = { day: 'numeric', month: 'short', year: 'numeric' };

export default function WeightPage() {
  const [range, setRange] = useState(90);
  const [editing, setEditing] = useState(null);
  const [limit, setLimit] = useState(30);
  const goals = useSettings();
  const remove = useRemove('body');
  const weights = useWeights();
  const trend = weightTrend(weights);
  const latest = trend.at(-1);
  const goal = Number(goals.weightGoal) || null;
  const shown = range ? trend.filter((r) => r.date > addDays(today(), -range)) : trend;

  return (
    <div className="page fit">
      <PageHead title="Weight"><Button primary onClick={() => setEditing({})}><Plus />Another day</Button></PageHead>
      <div className="weight grow">
        <Panel className="weight-now">
          {latest ? (
            <p className="huge"><b>{latest.weight.toFixed(1)}</b><span>kg, {latest.date === today() ? 'today' : formatDay(latest.date, LONG)}</span></p>
          ) : <Empty>Weigh yourself at the same time of day; the trend is clearer that way.</Empty>}
          <h3>Today</h3>
          <WeightLog day={today()} />
          {latest && <Facts trend={trend} weights={weights} goal={goal} height={Number(goals.height) || null} />}
        </Panel>
        <Chart
          title="Curve" icon={ChartSpline} kind="line" className="weight-curve" action={<Segmented label="Period" value={range} onChange={setRange} options={RANGES} />}
          data={shown.map((r) => ({ day: r.date, label: formatDay(r.date), ...r }))} titleOf={(r) => formatDay(r.date, FULL)}
          series={[{ key: 'trend', name: '7-day average' }, { key: 'weight', name: 'Measurement', dots: true }]}
          goal={goal ? { value: goal, name: 'Goal' } : null} empty={latest ? 'No measurements in this period.' : 'The curve appears after the first measurement.'}
        />
        <div className="stack">
          <Weeks weights={weights} />
          <Panel title="Measurements" icon={Scale}>
            {!latest && <Empty>Nothing written down yet.</Empty>}
            <ul className="rows">
              {[...weights].reverse().slice(0, limit).map((m) => (
                <li key={m.id} className="line">
                  <span>{formatDay(m.date, FULL)}</span><span className="line-end">{m.weight.toFixed(1)} kg</span>
                  <RowActions name={formatDay(m.date, FULL)} onEdit={() => setEditing(m)} onDelete={() => remove.mutate({ item: m })} />
                </li>
              ))}
            </ul>
            {weights.length > limit && <Button quiet onClick={() => setLimit(limit + 100)}>Show more</Button>}
          </Panel>
        </div>
      </div>
      {editing && <Modal title="Weight" onClose={() => setEditing(null)}><WeightForm metric={editing.id ? editing : undefined} onDone={() => setEditing(null)} /></Modal>}
    </div>
  );
}

/** Changes compare 7-day averages, so one heavy dinner does not look like a gain. */
function Facts({ trend, weights, goal, height }) {
  const latest = trend.at(-1);
  const pace = weightPace(trend);
  const reach = goal && goalDate(trend, goal);
  const extreme = (pick) => weights.reduce((a, b) => (pick(b.weight, a.weight) ? b : a));
  const [low, high] = [extreme((a, b) => a < b), extreme((a, b) => a > b)];
  const kg = (n) => (n === null ? '–' : `${signed(n)} kg`);
  const facts = [
    ['7-day average', `${latest.trend.toFixed(1)} kg`],
    ['Change in 7 days', kg(weightChange(trend, 7))],
    ['Change in 30 days', kg(weightChange(trend, 30))],
    ['Change in 90 days', kg(weightChange(trend, 90))],
    ['Pace, last 4 weeks', pace === null ? '–' : `${signed(pace, 2)} kg a week`],
    goal && ['Left to the goal', `${signed(goal - latest.trend)} kg`],
    goal && ['Goal at this pace', reach ? formatDay(reach, FULL) : '–'],
    ['Lowest', `${low.weight.toFixed(1)} kg, ${formatDay(low.date)}`],
    ['Highest', `${high.weight.toFixed(1)} kg, ${formatDay(high.date)}`],
    height && ['BMI', fmt(latest.trend / (height / 100) ** 2, 1)],
  ].filter(Boolean);
  return (
    <>
      <dl className="facts">{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
      {(!goal || !height) && <p className="muted small"><Link to="/settings">Set {[!goal && 'a target weight', !height && 'your height'].filter(Boolean).join(' and ')}</Link> to see more here.</p>}
    </>
  );
}

function Weeks({ weights }) {
  const weeks = weightByWeek(weights);
  return (
    <Panel title="Week by week" icon={CalendarRange}>
      {!weeks.length ? <Empty>Weekly averages appear after the first measurement.</Empty> : (
        <table>
          <thead><tr><th>Week from</th><th>Average</th><th>Change</th></tr></thead>
          <tbody>{weeks.map((w) => <tr key={w.monday}><td>{formatDay(w.monday)}</td><td>{w.mean.toFixed(1)} kg</td><td>{w.change === null ? '–' : signed(w.change)}</td></tr>)}</tbody>
        </table>
      )}
    </Panel>
  );
}
