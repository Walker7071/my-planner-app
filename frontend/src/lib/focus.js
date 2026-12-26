import { createContext, useContext } from 'react';

export const FocusContext = createContext(null);
export const useFocusTimer = () => useContext(FocusContext);

/** Minutes of work and break. */
export const FOCUS_PRESETS = [{ work: 25, rest: 5 }, { work: 50, rest: 10 }, { work: 90, rest: 20 }];
