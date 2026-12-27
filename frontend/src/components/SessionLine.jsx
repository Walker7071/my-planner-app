import { Link } from 'react-router-dom';
import { Play } from 'lucide-react';
import { useList } from '../lib/api';
import { formatDay } from '../lib/dates';
import { fmt } from '../lib/format';
import { ACTIVITY_ICONS, activityTone } from '../lib/modules';
import { planOf, planSize, setsOf, startLink, whenOf } from '../lib/training';
import { RowActions, Tile } from './ui';

/** Planned training that is still to be done, or was missed; `exercises` writes out the gym plan below it. */
export default function SessionLine({ entry, exercises, onSkip }) {
  const plan = planOf(entry, useList('workout-plans'));
  const missed = entry.state === 'missed';
  const details = [missed && 'Missed', whenOf(entry), entry.day !== entry.date && `moved from ${formatDay(entry.date, { weekday: 'short' })}`, entry.distanceKm && `${fmt(entry.distanceKm, 1)} km`, plan && planSize(plan)];
  return (
    <li className={missed ? 'planned missed' : 'planned'}>
      <div className="line">
        <Tile icon={ACTIVITY_ICONS[entry.type]} tone={activityTone(entry.type)} />
        <span><b>{entry.title}</b><small>{details.filter(Boolean).join(', ') || 'Planned'}</small></span>
        {entry.type === 'STRENGTH' && entry.state !== 'ahead' && <Link className="btn" to={startLink(entry)}>{missed ? 'Log it' : <><Play />Start</>}</Link>}
        {onSkip && <RowActions name={entry.title} deleteLabel="Skip this week" onDelete={onSkip} />}
      </div>
      {entry.note && <p className="task-note">{entry.note}</p>}
      {exercises && plan && <ul className="set-list">{plan.items.map((i, n) => <li key={n}><span>{i.exercise}</span><span className="muted">{setsOf(i)}</span></li>)}</ul>}
    </li>
  );
}
