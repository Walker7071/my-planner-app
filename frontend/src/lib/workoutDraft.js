import { today } from './dates';
import { groupSets } from './fitness';

const DRAFT = 'workoutDraft';
export const loadDraft = () => JSON.parse(localStorage.getItem(DRAFT));
export const saveDraft = (draft) => localStorage.setItem(DRAFT, JSON.stringify(draft));
export const clearDraft = () => localStorage.removeItem(DRAFT);

/** Numbers become text, because the inputs hold what was typed. */
export const toText = (sets) => sets.map((s) => ({ weight: s.weight ? String(s.weight) : '', reps: String(s.reps) }));

/** Editor state for a new session; from a plan the sets are laid out and only need numbers. */
export const newDraft = (plan) => ({
  date: today(), startedAt: Date.now(), name: plan?.name ?? '', durationMin: '', notes: '',
  exercises: (plan?.items ?? []).map((i) => ({ exercise: i.exercise, sets: Array.from({ length: i.sets }, () => ({ weight: '', reps: '', target: i.reps })) })),
});
export const editDraft = (w) => ({
  id: w.id, date: w.date, name: w.name, durationMin: w.durationMin ?? '', notes: w.notes ?? '',
  exercises: groupSets(w.sets).map((g) => ({ exercise: g.exercise, sets: toText(g.sets) })),
});
