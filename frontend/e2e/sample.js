import { MONDAY, day } from './dates.js';
import { addDays } from '../src/lib/dates.js';

const LISTS = ['tasks', 'courses', 'workouts', 'workout-plans', 'training-sessions', 'time-off', 'activities', 'habits', 'body', 'focus'];
const SETTINGS = { weekKmGoal: '30', weekGymGoal: '', weightGoal: '78', height: '181', semesterStart: addDays(MONDAY, -70), semesterEnd: addDays(MONDAY, 70), remindClasses: '30', remindTraining: '60', remindExams: '60', remindTasks: '15', 'lift.Deadlift': '', 'step.Deadlift': '', 'level.seen': '6', 'level.badges': 'far2 five1 gym1 tons1 pr1 scale1 full1 weeks1', 'level.quiet': 'yes' };

const lesson = (weekday, startsAt, endsAt, kind, room) => ({ weekday, startsAt, endsAt, kind, room, weeks: 'ALL' });
const COURSES = [
  { name: 'Databases', lecturer: 'Dr Nowak', ects: 6, absenceLimit: 2, absences: 1, classes: [lesson(1, '08:15', '09:45', 'LECTURE', 'A1'), lesson(3, '10:00', '11:30', 'LAB', '204')], grades: [{ title: 'Test 1', grade: 4.5, weight: 2 }] },
  { name: 'Linear algebra', lecturer: 'Prof. Zielińska', ects: 5, absenceLimit: 2, absences: 0, classes: [lesson(1, '10:00', '11:30', 'EXERCISE', '15'), lesson(2, '08:15', '09:45', 'LECTURE', 'Main hall')], grades: [] },
  { name: 'Object-oriented programming', lecturer: null, ects: 7, absenceLimit: null, absences: 0, classes: [lesson(4, '09:00', '11:30', 'LAB', '301'), lesson(4, '10:00', '11:30', 'SEMINAR', 'B4')], grades: [] },
];
const PLANS = [
  { name: 'Push', items: [{ exercise: 'Bench press', sets: 3, reps: '6-8', restMin: 3 }, { exercise: 'Overhead press', sets: 3, reps: '8-10' }, { exercise: 'Plank', sets: 2, reps: '30-45 s', restMin: 1 }] },
  { name: 'Pull + legs', items: [{ exercise: 'Deadlift', sets: 3, reps: '5', restMin: 3 }, { exercise: 'Pull-ups', sets: 3, reps: '8-10' }] },
];
const session = (weekday, type, title, more) => ({ weekday, type, title, part: null, startsAt: null, durationMin: null, distanceKm: null, note: null, startsOn: day(-41), endsOn: null, moves: [], ...more });
const SESSIONS = [
  session(1, 'RUN', 'Easy run', { startsAt: '06:30:00', distanceKm: 6 }),
  session(2, 'STRENGTH', 'Push', { startsAt: '18:00:00' }),
  session(3, 'RUN', 'Intervals', { part: 'EVENING' }),
  session(4, 'STRENGTH', 'Pull + legs', { startsAt: '18:00:00' }),
  session(6, 'RUN', 'Long run', { startsAt: '10:00:00', durationMin: 90, distanceKm: 14 }),
];
export const task = (title, dueDate, more) => ({ title, status: 'TODO', category: 'Other', priority: 'MEDIUM', repeat: 'NONE', dueDate, durationMin: null, description: null, ...more });
const TASKS = [
  task('Hand in the report', `${day(3)}T12:30:00`, { category: 'University', priority: 'HIGH', durationMin: 90 }),
  task('Pay the phone bill', `${day(1)}T00:00:00`, { category: 'Home' }),
  task('Buy groceries', `${day(4)}T16:15:00`, { durationMin: 45 }),
  task('Return the books', `${day(5)}T00:00:00`),
];
const sets = (exercise, weight, ...reps) => reps.map((r) => ({ exercise, weight, reps: r }));

/** Requests to the server of the test. */
export function client(url) {
  const api = async (path, body, method = body ? 'POST' : 'GET') => {
    const response = await fetch(`${url}/api/${path}`, { method, headers: body && { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
    const text = await response.text();
    if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${text}`);
    return text ? JSON.parse(text) : null;
  };
  api.find = async (list, name) => (await api(list)).find((x) => (x.title ?? x.name) === name);
  return api;
}

const clear = async (api, list) => { for (const x of await api(list)) await api(`${list}/${x.id}`, undefined, 'DELETE'); };

/** Empties the planner and fills it with an invented student who lifts and runs. */
export async function fill(api) {
  await clear(api, 'exams'); // they would go with their subjects
  await Promise.all(LISTS.map((list) => clear(api, list)));
  await api('settings', SETTINGS, 'PUT');
  const all = (list, items) => items.reduce((before, item) => before.then(() => api(list, item)), Promise.resolve());
  const weeks = [-3, -2, -1].map((w) => w * 7);
  await Promise.all([
    all('tasks', TASKS),
    all('courses', COURSES).then(async () => {
      const { id } = await api.find('courses', 'Databases');
      await api('exams', { title: 'Databases', kind: 'EXAM', startsAt: `${day(11)}T09:00:00`, courseId: id, room: 'Main hall', notes: null });
      await api('exams', { title: 'Matrices test', kind: 'TEST', startsAt: `${day(5)}T12:00:00`, courseId: null, room: null, notes: null });
    }),
    all('workout-plans', PLANS).then(() => all('training-sessions', SESSIONS)),
    all('workouts', weeks.flatMap((w, i) => [
      { date: day(2 + w), name: 'Push', durationMin: 60, sets: [...sets('Bench press', 75 + i * 2.5, 8, 8, i === 2 ? 8 : 7), ...sets('Overhead press', 45, 7, 6, 6), { exercise: 'Plank', weight: 0, reps: 0, seconds: 30 + i * 5 }, { exercise: 'Plank', weight: 0, reps: 0, seconds: 30 }] },
      { date: day(4 + w), name: 'Pull + legs', durationMin: 65, sets: [...sets('Deadlift', 110 + i * 5, 5, 5, 5), ...sets('Pull-ups', 0, 8 + i, 7, 7)] },
    ])),
    all('activities', [...weeks.flatMap((w, i) => [[1, 'Easy run', 6000], [3, 'Intervals', 8000], [6, 'Long run', 12000 + i * 1000]].map(([n, name, distanceM]) => (
      { type: 'RUN', name, startTime: `${day(n + w)}T06:40:00`, distanceM, durationS: Math.round(distanceM * 0.33), avgHr: 150, elevationM: 40 }))),
    { type: 'RUN', name: 'Easy run', startTime: `${day(1)}T07:10:00`, distanceM: 6200, durationS: 2050, avgHr: 147, elevationM: 20 }]),
    all('body', Array.from({ length: 30 }, (_, i) => ({ date: day(2 - i), weight: Math.round((81 + i * 0.04 + Math.sin(i * 2.3) * 0.4) * 10) / 10 }))),
    all('focus', [1, 2].map((n) => ({ finishedAt: `${day(n)}T15:00:00`, minutes: 50, taskTitle: 'Studying' }))),
    Promise.all([['Stretching', 7], ['Read for 20 min', 5]].map(async ([name, weeklyTarget], k) => {
      const { id } = await api('habits', { name, weeklyTarget });
      for (let i = 0; i < 14; i++) if ((i + k) % 3) await api(`habits/${id}/days/${day(2 - i)}`, undefined, 'PUT');
    })),
    Promise.all([1, 2, 3, 4, 5, 6].map((n) => api(`days/${day(n - 7)}`, { mood: (n % 5) + 1, note: '' }, 'PUT'))),
  ]);
  for (const d of await api('days')) if (d.date >= MONDAY && (d.mood || d.note)) await api(`days/${d.date}`, { mood: 0, note: '' }, 'PUT');
}
