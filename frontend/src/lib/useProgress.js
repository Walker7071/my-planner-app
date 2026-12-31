import { useMemo } from 'react';
import { useList, useSettings } from './api';
import { today } from './dates';
import { progressOf } from './level';
import { useTrainingLists } from './useTraining';

/** Points, level and badges as they stand now. */
export function useProgress() {
  const training = useTrainingLists();
  const [tasks, habits, focus, body] = [useList('tasks'), useList('habits'), useList('focus'), useList('body')];
  const settings = useSettings();
  const day = today();
  return useMemo(() => progressOf({ ...training, tasks, habits, focus, body, settings }, day), [training, tasks, habits, focus, body, settings, day]);
}
