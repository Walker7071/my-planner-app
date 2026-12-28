import { useMemo } from 'react';
import { useList, useSettings } from './api';
import { volume } from './fitness';
import { planWeek } from './training';

/** What the training plan is matched with. */
export function useTrainingLists() {
  const [sessions, workouts, activities, timeOff] = [useList('training-sessions'), useList('workouts'), useList('activities'), useList('time-off')];
  return useMemo(() => ({ sessions, workouts, activities, timeOff }), [sessions, workouts, activities, timeOff]);
}

/** Everything that can lie on a day. */
export function useDayLists() {
  const training = useTrainingLists();
  const [courses, exams, tasks] = [useList('courses'), useList('exams'), useList('tasks')];
  const settings = useSettings();
  return useMemo(() => ({ ...training, courses, exams, tasks, settings }), [training, courses, exams, tasks, settings]);
}

/** A function that tells the kilograms lifted in some sets. */
export function useVolume() {
  const settings = useSettings();
  return (sets) => volume(sets, settings);
}

export function useWeekPlan(day) {
  const lists = useTrainingLists();
  return useMemo(() => planWeek(day, lists), [day, lists]);
}
