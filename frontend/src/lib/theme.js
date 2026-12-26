import { useSyncExternalStore } from 'react';

/** 'dark' (black) is the default; index.html applies a saved theme before the first paint. */
const root = document.documentElement;
const listeners = new Set();
const read = () => root.dataset.theme ?? 'dark';

export function setTheme(theme) {
  root.dataset.theme = theme;
  localStorage.setItem('theme', theme);
  listeners.forEach((l) => l());
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useTheme = () => useSyncExternalStore(subscribe, read);
