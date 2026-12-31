import { useState } from 'react';
import { ChartColumn, CircleHelp, Layers, Medal as MedalIcon, Route } from 'lucide-react';
import { Chart } from '../components/charts';
import { BadgeMedal, RankMedal } from '../components/Medal';
import Rings from '../components/Rings';
import { Button, Empty, Modal, PageHead, Panel, Switch, Tile } from '../components/ui';
import { api, useAction, useSettings } from '../lib/api';
import { formatDay, formatPast } from '../lib/dates';
import { clock, fmt, sum } from '../lib/format';
import { PARTS, RANKS, XP, inOrder } from '../lib/level';
import { partOf } from '../lib/modules';
import { useProgress } from '../lib/useProgress';

/** What everything saved in the planner adds up to: points, a level with a name, and badges. */
export default function LevelPage() {
  const progress = useProgress();
  const [rules, setRules] = useState(false);
  const earned = progress.badges.filter((b) => b.day).length;
  return (
    <div className="page fit">
      <PageHead title="Level"><Button onClick={() => setRules(true)}><CircleHelp />How points work</Button></PageHead>
      <div className="level grow">
        <You progress={progress} />
        <Panel title="Road to Legend" icon={Route} className="road-panel">
          <ol className="road">
            {RANKS.map((r) => {
              const reached = progress.level >= r.level;
              const current = progress.rank === r;
              return (
                <li key={r.id} className={current ? 'current' : undefined} aria-current={current ? 'step' : undefined}>
                  <RankMedal rank={r} off={!reached} /><b>{r.name}</b><small>Level {r.level}</small>
                </li>
              );
            })}
          </ol>
        </Panel>
        <Panel title="Where it comes from" icon={Layers} className="parts-panel">
          <ul className="life">
            {progress.parts.map(({ part, level, into, size, xp }) => {
              const { label, icon, tone } = partOf(part);
              return (
                <li key={part} data-tone={tone}>
                  <Tile icon={icon} />
                  <span><b>{label}</b><small>{fmt(xp)} XP</small></span>
                  <span className="bar-track" role="progressbar" aria-label={`${label}, way to level ${level + 1}`} aria-valuenow={Math.round((into / size) * 100)} aria-valuemin="0" aria-valuemax="100"><i style={{ width: `${(into / size) * 100}%` }} /></span>
                  <b className="life-level">{level}</b>
                </li>
              );
            })}
          </ul>
        </Panel>
        <Chart title="Points a week" icon={ChartColumn} className="points" format={(v) => fmt(v)} empty="The first points appear here after a workout, a run or a finished task."
          data={progress.weeks.map((w) => ({ ...w, label: formatDay(w.monday) }))} series={PARTS.map((part) => ({ key: part, name: partOf(part).label, tone: partOf(part).tone }))} />
        <Panel title="Badges" icon={MedalIcon} className="badges-panel" action={<span className="muted">{earned} of {progress.badges.length}</span>}>
          <ul className="badges">{inOrder(progress.badges).map((b) => <Badge key={b.id} badge={b} />)}</ul>
        </Panel>
      </div>
      {rules && <Modal title="How points work" onClose={() => setRules(false)}><Rules /></Modal>}
    </div>
  );
}

function You({ progress }) {
  const { level, into, size, rank, nextRank, today } = progress;
  const points = sum(today, (e) => e.xp);
  return (
    <Panel className="you" aria-label="Your level">
      <Rings rings={[{ key: 'level', tone: 'yellow', share: into / size }]} thick={9} label={`Level ${level}, ${into} of ${size} points to the next one`}>
        <small>Level</small><b>{level}</b>
      </Rings>
      <div className="you-rank"><RankMedal rank={rank} /><span><b>{rank.name}</b><small>{nextRank ? `${nextRank.name} at level ${nextRank.level}` : 'There is nothing above this'}</small></span></div>
      <p className="you-left"><b>{fmt(size - into)} XP</b> to level {level + 1}</p>
      <div className="you-today">
        <h3>Today{points > 0 && <span>+{fmt(points)} XP</span>}</h3>
        {!today.length ? <Empty>Nothing yet. A workout, a kilometre or a ticked habit adds points.</Empty> : (
          <ul>{today.map((e, i) => <li key={i} data-tone={partOf(e.part).tone}><i className="swatch" /><span>{e.title}</span><b>+{e.xp}</b></li>)}</ul>
        )}
      </div>
    </Panel>
  );
}

const DIGITS = { km: 1, t: 1, h: 1 };
/** "62.3 / 100 km", "27:10 / 25:00" (the best time so far) or "3 of 5" */
function howFar({ value, goal, unit }) {
  if (unit === 'time') return value === null ? 'No run of this length yet' : `${clock(value)} / ${clock(goal)}`;
  if (unit === 'of 5') return `${value} of 5`;
  return `${fmt(value, DIGITS[unit])} / ${fmt(goal, DIGITS[unit])} ${unit}`;
}

function Badge({ badge }) {
  const { name, text, day, share } = badge;
  return (
    <li className={day ? 'badge' : 'badge off'} data-tone={partOf(badge.part).tone}>
      <BadgeMedal badge={badge} />
      <b>{name}</b>
      <small>{text}</small>
      {day ? <small className="when">{formatPast(day)}</small> : <><span className="bar-track"><i style={{ width: `${Math.min(100, share * 100)}%` }} /></span><small className="when">{howFar(badge)}</small></>}
    </li>
  );
}

function Rules() {
  const settings = useSettings();
  const save = useAction((values) => api('settings', { method: 'PUT', body: values }), ['settings']);
  const lines = [
    ['gym', 'A gym workout', XP.workout], ['run', 'A kilometre of a run', XP.km.RUN], ['run', 'A kilometre walked, ridden or swum', `${XP.km.WALK}, ${XP.km.BIKE} or ${XP.km.SWIM}`],
    ['plan', `A finished task, up to ${XP.tasksADay} a day`, XP.task], ['mind', `A ticked habit, up to ${XP.habitsADay} a day`, XP.habit],
    ['focus', `${XP.focusMinutes} minutes of focus`, 1], ['body', 'A day with a weighing', XP.weight],
  ];
  return (
    <div className="rules">
      <table><tbody>{lines.map(([part, text, xp]) => <tr key={text}><th scope="row"><i className="swatch" data-tone={partOf(part).tone} />{text}</th><td>{xp} XP</td></tr>)}</tbody></table>
      <p>Every level takes 100 XP more than the one before it.</p>
      <p className="muted">Everything is counted from what is saved here, the past included, so deleting something takes its points away. A day without points costs nothing, and days marked as time off do not break a row.</p>
      <Switch label="Celebrate new levels and badges" checked={!settings['level.quiet']} onChange={(e) => save.mutate({ 'level.quiet': e.target.checked ? '' : 'yes' })} />
    </div>
  );
}
