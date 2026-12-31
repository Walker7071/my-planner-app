import { today } from './dates';
import { groupSets, holdText } from './fitness';
import { lastSets, nextWeight } from './progress';
import { setsOf, targetOf } from './training';

const DRAFT = 'workoutDraft';

/** Whether nothing would be lost without it: a saved workout that was only looked at, or a new one without a single result. */
export function isUntouched(draft, workouts) {
  if (!draft.id) return !draft.exercises.some((e) => e.sets.some((s) => s.reps || s.seconds));
  const saved = workouts.find((w) => w.id === draft.id);
  return Boolean(saved) && JSON.stringify(editDraft(saved)) === JSON.stringify(draft);
}

/**
 * The workout in progress, or a saved one with changes that are not saved yet. A new one without a result is forgotten once its
 * day is over, or once the same one was saved, perhaps on the other device.
 */
export function loadDraft(workouts) {
  const draft = JSON.parse(localStorage.getItem(DRAFT));
  if (!draft || !isUntouched(draft, workouts)) return draft;
  const begun = !draft.id && draft.date === today() && !workouts.some((w) => w.date === draft.date && w.name === draft.name.trim());
  return begun ? draft : null;
}
export const saveDraft = (draft) => localStorage.setItem(DRAFT, JSON.stringify(draft));
export const clearDraft = () => localStorage.removeItem(DRAFT);

/** Numbers become text, because the inputs hold what was typed. */
export const toText = (sets) => sets.map((s) => ({ weight: s.weight ? String(s.weight) : '', reps: s.reps ? String(s.reps) : '', seconds: s.seconds ? holdText(s.seconds).replace(' s', '') : '' }));

/** Editor state for a new session; from a plan the sets are laid out with today's weight and only need reps. A past day has no running clock. */
export function newDraft(plan, day = today(), workouts = [], settings = {}) {
  const last = lastSets(workouts, day);
  return {
    date: day, startedAt: day === today() ? Date.now() : null, name: plan?.name ?? '', durationMin: '', notes: '',
    exercises: (plan?.items ?? []).map((i) => {
      const weight = nextWeight(last.get(i.exercise), i, settings)?.weight;
      return {
        exercise: i.exercise, goal: [setsOf(i), targetOf(i)].filter(Boolean).join(', '), plan: { sets: i.sets, reps: i.reps, restMin: i.restMin },
        sets: Array.from({ length: i.sets }, () => ({ weight: weight ? String(weight) : '', reps: '', seconds: '', target: i.reps })),
      };
    }),
  };
}
/** What the address asks for: ?start=name&day=..., ?repeat=id, ?edit=id, ?new, or ?workout for the one in progress. */
export const asksForWorkout = (params) => ['start', 'repeat', 'edit', 'new', 'workout'].some((key) => params.has(key));
export function draftFor(params, plans, workouts, settings) {
  const start = params.get('start');
  if (start) return newDraft(plans.find((p) => p.name === start) ?? { name: start }, params.get('day') ?? undefined, workouts, settings);
  const saved = workouts.find((w) => String(w.id) === (params.get('edit') ?? params.get('repeat')));
  if (!saved) return newDraft();
  return params.has('edit') ? editDraft(saved) : { ...editDraft(saved), id: undefined, date: today(), durationMin: '', notes: '', startedAt: Date.now() };
}
export const editDraft = (w) => ({
  id: w.id, date: w.date, name: w.name, durationMin: w.durationMin ?? '', notes: w.notes ?? '',
  exercises: groupSets(w.sets).map((g) => ({ exercise: g.exercise, sets: toText(g.sets) })),
});
