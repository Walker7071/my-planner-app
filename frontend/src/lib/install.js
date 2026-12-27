import { useSyncExternalStore } from 'react';
import { AWAY } from './phone';

// The browser of the phone offers once to put the planner on the home screen; the offer is kept until the user wants it.
let offer = null;
const listeners = new Set();
const publish = (next) => {
  offer = next;
  listeners.forEach((l) => l());
};
if (AWAY) {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); publish(e); });
  window.addEventListener('appinstalled', () => publish(null));
}

const subscribe = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };
/** A function that opens the question of the browser, or null when there is nothing to install. */
export const useInstall = () => {
  const ready = useSyncExternalStore(subscribe, () => offer);
  return ready && (() => { ready.prompt(); publish(null); });
};
export const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches;
