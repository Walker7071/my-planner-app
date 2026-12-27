import { addDays, formatDay, today as currentDay } from './dates.js';
import { dayPlanner, daysAhead } from './clashes.js';
import { hourOf } from './schedule.js';

const HOUR = 60;
const DAY = 24 * HOUR;
/** The evening before an exam. */
const EVENING = 18 * HOUR;
/** After a break this long, the next class is worth another reminder. */
const BREAK = HOUR;
const WEEKS = 4;

export const LEADS = [{ id: 'off', label: 'Off' }, { id: '10', label: '10 minutes before' }, { id: '15', label: '15 minutes before' }, { id: '30', label: '30 minutes before' }, { id: '60', label: '1 hour before' }, { id: '90', label: '1.5 hours before' }, { id: '120', label: '2 hours before' }];
/** The names of the settings, each with what holds until something is chosen. */
export const REMINDERS = { remindClasses: '30', remindTraining: '60', remindExams: '60', remindTasks: '15' };

/** Minutes, or null when it is off. */
export const leadOf = (settings, name) => (settings[name] === 'off' ? null : Number(settings[name] ?? REMINDERS[name]));

const pad = (n) => String(n).padStart(2, '0');
/** A day and minutes after its midnight, also negative ones, as a local time. */
const moment = (day, minutes) => {
  const days = Math.floor(minutes / DAY);
  const rest = minutes - days * DAY;
  return `${addDays(day, days)}T${pad(Math.floor(rest / HOUR))}:${pad(rest % HOUR)}:00`;
};

const SETTING = { class: 'remindClasses', session: 'remindTraining', exam: 'remindExams', task: 'remindTasks' };

/** What to be reminded of in the next weeks: [{ at, until, title, text, path }], by time. `now` is a local time like "2027-01-04T09:30:00". */
export function remindersAhead(lists, now, today = currentDay()) {
  const planner = dayPlanner(lists, today);
  const reminders = [];
  for (const day of daysAhead(WEEKS, today)) {
    let free = -BREAK; // the end of the last class
    for (const e of planner(day)) {
      if (e.from === null || !SETTING[e.kind] || e.done || e.missed) continue;
      const lead = leadOf(lists.settings, SETTING[e.kind]);
      const first = e.kind !== 'class' || e.from - free >= BREAK;
      if (e.kind === 'class') free = Math.max(free, e.to);
      if (lead === null || !first) continue;
      const until = moment(day, e.from);
      const what = [`${e.approx ? 'Around' : 'At'} ${hourOf(e.from)}`, e.kind !== 'task' && e.detail].filter(Boolean).join(', ');
      reminders.push({ at: moment(day, e.from - lead), until, title: e.title.slice(0, 255), text: what.slice(0, 255), path: `/?day=${day}` });
      if (e.kind === 'exam') reminders.push({ at: moment(day, EVENING - DAY), until, title: `Tomorrow: ${e.title}`.slice(0, 255), text: `${formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}, ${what}`.replace(', At', ', at').slice(0, 255), path: `/?day=${day}` });
    }
  }
  // The server keeps those that are due and tells them once, so a reminder counts until the thing itself begins.
  return reminders.filter((r) => r.until > now).sort((a, b) => a.at.localeCompare(b.at));
}
