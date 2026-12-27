import { useMemo } from 'react';
import { useList, useSettings } from './api';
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

export function useWeekPlan(day) {
  const lists = useTrainingLists();
  return useMemo(() => planWeek(day, lists), [day, lists]);
}
