import { useSyncExternalStore } from 'react';

/** 'dark' (black) is the default; index.html applies a saved theme before the first paint. */
const root = document.documentElement;
const listeners = new Set();
const read = () => root.dataset.theme ?? 'dark';

export function setTheme(theme) {
  root.dataset.theme = theme;
  // The bar with the clock above the app on the phone.
  document.querySelector('meta[name="theme-color"]').content = theme === 'light' ? '#ffffff' : '#000000';
  localStorage.setItem('theme', theme);
  listeners.forEach((l) => l());
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useTheme = () => useSyncExternalStore(subscribe, read);
