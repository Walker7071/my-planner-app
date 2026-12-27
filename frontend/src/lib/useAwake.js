import { useEffect } from 'react';

/** Keeps the screen of the phone on, for example during a workout. The browser lets go of it whenever the page is hidden. */
export function useAwake(on) {
  useEffect(() => {
    if (!on || !navigator.wakeLock) return undefined;
    let lock = null;
    let over = false;
    const ask = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then((given) => { if (over) given.release(); else lock = given; }, () => {});
    };
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      over = true;
      document.removeEventListener('visibilitychange', ask);
      lock?.release();
    };
  }, [on]);
}
