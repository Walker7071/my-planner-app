import { api, useAction, useList, useRemove, useReplace } from './api';
import { formatDay } from './dates';
import { repeats } from './repeat';
import { discarded } from './schedule';
import { toast } from './toast';
import { asPlanned, broughtBack } from './training';

const LISTS = { task: 'tasks', exam: 'exams', activity: 'activities', workout: 'workouts', off: 'time-off' };
const DATE = { weekday: 'short', day: 'numeric', month: 'short' };

/** Takes an entry off its day at once, with an undo. Of what repeats only this one time goes, the other weeks stay. */
export function useDiscard() {
  const [sessions, courses] = [useList('training-sessions'), useList('courses')];
  const replace = useReplace();
  const remove = useRemove();
  const skip = useAction((task) => api(`tasks/${task.id}/skip`, { method: 'POST' }), ['tasks']);
  const restore = useAction((task) => api(`tasks/${task.id}`, { method: 'PUT', body: task }), ['tasks']);
  return (entry) => {
    const { kind, item, day, title } = entry;
    const change = discarded(entry, { sessions, courses });
    if (change) replace(change, `${title} ${kind === 'class' ? 'cancelled' : 'skipped'} on ${formatDay(day, DATE)}`);
    else if (kind === 'task' && repeats(item)) {
      skip.mutate(item, { onSuccess: (next) => toast(`${title}: next on ${formatDay(next.dueDate, DATE)}`, { action: 'Undo', onAction: () => restore.mutate(item) }) });
    } else remove.mutate({ item, list: LISTS[kind] });
  };
}

/** Puts a session that was moved back where the plan has it. */
export function useBackToPlan() {
  const sessions = useList('training-sessions');
  const replace = useReplace();
  return (session) => replace(asPlanned(session, sessions), `${session.title}: back to the plan`);
}

/** Brings a skipped session back into its week. */
export function useBringBack() {
  const sessions = useList('training-sessions');
  const replace = useReplace();
  return (session) => replace(broughtBack(session, sessions), `${session.title} is back`);
}
