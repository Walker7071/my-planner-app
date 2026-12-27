/** Keeps the pages of the program on the phone (sw.js), so that it also opens without a connection. */
export function keepPages() {
  const workers = navigator.serviceWorker;
  if (!workers) return;
  const opened = Date.now();
  const replacing = Boolean(workers.controller);
  workers.register('/sw.js').then((registration) => {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') registration.update().catch(() => {}); });
  }).catch(() => {}); // without it the planner works as long as the computer can be reached

  // A new version of the program has arrived: show it at once right after the start, otherwise when nobody is looking.
  workers.addEventListener('controllerchange', () => {
    if (!replacing) return;
    const busy = document.querySelector('dialog[open]') || document.activeElement?.matches('input, textarea, select');
    if (Date.now() - opened < 10_000 && !busy) window.location.reload();
    else document.addEventListener('visibilitychange', () => window.location.reload(), { once: true });
  });
}
