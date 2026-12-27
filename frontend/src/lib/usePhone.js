import { useSyncExternalStore } from 'react';

/** The width under which the menu lies at the bottom; the same as in index.css. */
const query = window.matchMedia('(max-width: 860px)');
const subscribe = (listener) => {
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
};
export const usePhone = () => useSyncExternalStore(subscribe, () => query.matches);
