import { useEffect, useState } from 'react';

/** The current moment, refreshed every few seconds: enough for a clock that shows minutes. */
export function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 5000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
