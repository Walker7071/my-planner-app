import { useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { formatDay } from '../lib/dates';
import { hourOf } from '../lib/schedule';
import { useReschedule } from '../lib/useReschedule';
import { Button } from './ui';

const DATE = { weekday: 'short', day: 'numeric', month: 'short' };

/** Planned training that meets a class, an exam or other training, each with a free place to move it to at a press. */
export default function Clashes({ clashes, limit = 3 }) {
  const reschedule = useReschedule();
  const [all, setAll] = useState(false);
  if (!clashes.length) return null;
  return (
    <ul className="clashes" aria-label="Training that clashes">
      {clashes.slice(0, all ? undefined : limit).map(({ entry, other, to }) => (
        <li key={entry.key} data-tone="red">
          <TriangleAlert aria-hidden="true" />
          <span><b>{entry.title}, {formatDay(entry.day, DATE)}, {entry.when?.toLowerCase() ?? hourOf(entry.from)}</b>
            <small>{other.from < entry.to && other.to > entry.from ? 'At the same time as' : 'Too little time next to'} {other.title}, {other.when?.toLowerCase() ?? `${hourOf(other.from)}–${hourOf(other.to)}`}</small></span>
          {to ? <Button onClick={() => reschedule(entry, to)}>Move to {to.day !== entry.day && `${formatDay(to.day, { weekday: 'short' })} `}{hourOf(to.from)}</Button> : <small>No free place this week</small>}
        </li>
      ))}
      {!all && clashes.length > limit && <li><Button quiet onClick={() => setAll(true)}>Show {clashes.length - limit} more</Button></li>}
    </ul>
  );
}
