import { useMemo } from 'react';
import { clashesOn } from './clashes';
import { useDayLists } from './useTraining';

/** Training on the given days that meets something else. */
export function useClashes(days) {
  const lists = useDayLists();
  return useMemo(() => clashesOn(days, lists), [days, lists]);
}
