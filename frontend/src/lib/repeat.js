import { addDays, nextMonth, nowLocal } from './dates.js';

export const repeats = (task) => Boolean(task.repeat) && task.repeat !== 'NONE';

const STEPS = { DAILY: (day) => addDays(day, 1), WEEKLY: (day) => addDays(day, 7), MONTHLY: nextMonth };

/** When a repeating task comes next, never in the past; the server has the same rule in TaskController. */
export function nextDue({ repeat, repeatFrom, dueDate }, now = nowLocal()) {
  const from = repeatFrom ?? dueDate ?? now;
  let day = from.slice(0, 10);
  do day = STEPS[repeat](day); while (day < now.slice(0, 10));
  return day + from.slice(10);
}
