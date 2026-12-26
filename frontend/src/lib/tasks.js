import { useSave } from './api';
import { timeOf, today } from './dates';

export const dayOfTask = (task) => task.dueDate?.slice(0, 10) ?? null;

/** Late means: unfinished and due before today, or earlier today at a given hour. */
export const isLate = (task) => {
  const day = dayOfTask(task);
  if (!day || task.status === 'DONE') return false;
  const time = timeOf(task.dueDate);
  return day < today() || (day === today() && time !== '' && time < new Date().toTimeString().slice(0, 5));
};

const RANK = { HIGH: 0, MEDIUM: 1, LOW: 2 };
/** Unfinished first, then by date and hour, then by priority. */
export const byUrgency = (a, b) =>
  (a.status === 'DONE') - (b.status === 'DONE')
  || (a.dueDate ?? '9').localeCompare(b.dueDate ?? '9')
  || (RANK[a.priority] ?? 1) - (RANK[b.priority] ?? 1);

export function useSetStatus() {
  const { mutate } = useSave('tasks');
  return (task, status) => mutate({ ...task, status });
}
