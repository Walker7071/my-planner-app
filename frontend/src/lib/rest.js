import { useSyncExternalStore } from 'react';

// The pause between two sets. It lives outside the pages, so it goes on while the user looks at something else.
let current = null; // { endsAt, seconds }
const listeners = new Set();
const publish = (next) => {
  current = next;
  listeners.forEach((l) => l());
};

export const startRest = (seconds) => publish({ endsAt: Date.now() + seconds * 1000, seconds });
export const extendRest = (seconds) => current && publish({ endsAt: current.endsAt + seconds * 1000, seconds: current.seconds + seconds });
export const stopRest = () => current && publish(null);

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useRest = () => useSyncExternalStore(subscribe, () => current);
