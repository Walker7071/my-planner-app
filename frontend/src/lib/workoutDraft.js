import { today } from './dates';
import { groupSets, holdText } from './fitness';
import { lastSets, nextWeight } from './progress';
import { setsOf, targetOf } from './training';

const DRAFT = 'workoutDraft';
export const loadDraft = () => JSON.parse(localStorage.getItem(DRAFT));
export const saveDraft = (draft) => localStorage.setItem(DRAFT, JSON.stringify(draft));
export const clearDraft = () => localStorage.removeItem(DRAFT);

/** Numbers become text, because the inputs hold what was typed. */
export const toText = (sets) => sets.map((s) => ({ weight: s.weight ? String(s.weight) : '', reps: s.reps ? String(s.reps) : '', seconds: s.seconds ? holdText(s.seconds).replace(' s', '') : '' }));

/** Editor state for a new session; from a plan the sets are laid out with today's weight and only need reps. A past day has no running clock. */
export function newDraft(plan, day = today(), workouts = []) {
  const last = lastSets(workouts, day);
  return {
    date: day, startedAt: day === today() ? Date.now() : null, name: plan?.name ?? '', durationMin: '', notes: '',
    exercises: (plan?.items ?? []).map((i) => {
      const weight = nextWeight(last.get(i.exercise), i)?.weight;
      return {
        exercise: i.exercise, goal: [setsOf(i), targetOf(i)].filter(Boolean).join(', '), plan: { sets: i.sets, reps: i.reps, restMin: i.restMin },
        sets: Array.from({ length: i.sets }, () => ({ weight: weight ? String(weight) : '', reps: '', seconds: '', target: i.reps })),
      };
    }),
  };
}
/** What the address asks for: ?start=name&day=..., ?repeat=id, ?edit=id, ?new, or ?workout for the one in progress. */
export const asksForWorkout = (params) => ['start', 'repeat', 'edit', 'new', 'workout'].some((key) => params.has(key));
export function draftFor(params, plans, workouts) {
  const start = params.get('start');
  if (start) return newDraft(plans.find((p) => p.name === start) ?? { name: start }, params.get('day') ?? undefined, workouts);
  const saved = workouts.find((w) => String(w.id) === (params.get('edit') ?? params.get('repeat')));
  if (!saved) return newDraft();
  return params.has('edit') ? editDraft(saved) : { ...editDraft(saved), id: undefined, date: today(), durationMin: '', notes: '', startedAt: Date.now() };
}
export const editDraft = (w) => ({
  id: w.id, date: w.date, name: w.name, durationMin: w.durationMin ?? '', notes: w.notes ?? '',
  exercises: groupSets(w.sets).map((g) => ({ exercise: g.exercise, sets: toText(g.sets) })),
});
