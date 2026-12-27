// Calendar days are "YYYY-MM-DD" strings in local time; Date objects are only used for arithmetic and formatting.
const pad = (n) => String(n).padStart(2, '0');

export const toDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => toDay(new Date());
export const toDate = (day) => new Date(`${day.slice(0, 10)}T12:00:00`);

export const addDays = (day, n) => {
  const d = toDate(day);
  d.setDate(d.getDate() + n);
  return toDay(d);
};

export const addMonths = (day, n) => {
  const d = toDate(day);
  return toDay(new Date(d.getFullYear(), d.getMonth() + n, 1, 12));
};

/** The same day of the next month, or its last one: 31 January is followed by 28 February. */
export const nextMonth = (day) => {
  const d = toDate(day);
  const last = new Date(d.getFullYear(), d.getMonth() + 2, 0).getDate();
  return toDay(new Date(d.getFullYear(), d.getMonth() + 1, Math.min(d.getDate(), last), 12));
};

export const daysBetween = (from, to) => Math.round((toDate(to) - toDate(from)) / 86_400_000);

/** 1 = Monday, 7 = Sunday. */
export const weekdayOf = (day) => ((toDate(day).getDay() + 6) % 7) + 1;
/** Monday of the week that contains the day. */
export const weekStart = (day) => addDays(day, 1 - weekdayOf(day));
export const weekDays = (day) => Array.from({ length: 7 }, (_, i) => addDays(weekStart(day), i));

/** The last `count` days, oldest first, ending with `end`. */
export const lastDays = (count, end = today()) => Array.from({ length: count }, (_, i) => addDays(end, i - count + 1));
/** Mondays of the last `count` weeks, oldest first. */
export const lastWeeks = (count, end = today()) => Array.from({ length: count }, (_, i) => addDays(weekStart(end), (i - count + 1) * 7));

/** "YYYY-MM-DDTHH:mm:ss" for the current moment, local time. */
export const nowLocal = () => {
  const d = new Date();
  return `${toDay(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
};

/** Midnight means "no particular hour". */
export const timeOf = (dateTime) => {
  const time = dateTime?.slice(11, 16);
  return time && time !== '00:00' ? time : '';
};

export const formatDay = (day, options = { day: 'numeric', month: 'short' }) =>
  toDate(day).toLocaleDateString('en-GB', options);

/** '22 Dec', with the year only when it is not this one. */
export const formatPast = (day) => formatDay(day, { day: 'numeric', month: 'short', ...(day.slice(0, 4) !== today().slice(0, 4) && { year: '2-digit' }) });
