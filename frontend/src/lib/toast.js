import { useSyncExternalStore } from 'react';

// One message at a time, callable from anywhere (also outside components).
let current = null;
let timer;
const listeners = new Set();
const publish = (next) => {
  current = next;
  listeners.forEach((l) => l());
};

export function toast(message, options) {
  clearTimeout(timer);
  publish({ id: Date.now(), message, ...options });
  timer = setTimeout(() => publish(null), options?.action || options?.error ? 7000 : 3000);
}
export const closeToast = () => publish(null);

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useToast = () => useSyncExternalStore(subscribe, () => current);
