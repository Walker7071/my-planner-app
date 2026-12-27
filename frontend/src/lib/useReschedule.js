import { useList, useReplace } from './api';
import { formatDay } from './dates';
import { hourOf, rescheduled } from './schedule';

/** Moves or stretches an entry of the day at once and offers an undo. */
export function useReschedule() {
  const [sessions, timeOff] = [useList('training-sessions'), useList('time-off')];
  const replace = useReplace();
  return (entry, to) => {
    const change = rescheduled(entry, to, sessions, timeOff);
    if (!change) return;
    const when = [formatDay(to.day, { weekday: 'short', day: 'numeric', month: 'short' }), to.from !== null && hourOf(to.from)].filter(Boolean).join(', ');
    replace(change, `${entry.title}: ${when}${entry.kind === 'session' ? ' (this week only)' : ''}`);
  };
}
