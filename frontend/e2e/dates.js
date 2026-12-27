import { addDays, today, weekStart } from '../src/lib/dates.js';

// The server lives in the present, the browser on the Wednesday of the week after it, at 9:20. So a test sees the same week
// whatever day it runs on.
export const MONDAY = addDays(weekStart(today()), 7);
/** A day of the browser's week: 1 is its Monday, 3 its today, 8 the Monday after it, -6 the Monday before it. */
export const day = (n) => addDays(MONDAY, n - 1);
export const NOW = new Date(`${day(3)}T09:20:00`);
