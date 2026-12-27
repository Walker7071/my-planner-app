import { useRef } from 'react';

const FAR = 60; // px
const QUICK = 700; // ms
const EDGE = 28; // px that belong to the back gesture of the phone
const OWN = 'input, textarea, select, .hour-grid.many, .table-wrap, .chart'; // what the finger moves or uses itself

/** The props of an area on which a swipe goes on (1) or back (-1). */
export function useSwipe(onStep) {
  const from = useRef(null);
  return {
    onTouchStart: (e) => {
      const { clientX: x, clientY: y } = e.touches[0];
      const ours = e.touches.length === 1 && x > EDGE && x < window.innerWidth - EDGE && !e.target.closest(OWN);
      from.current = ours ? { x, y, at: e.timeStamp } : null;
    },
    onTouchEnd: (e) => {
      const start = from.current;
      from.current = null;
      if (!start || e.timeStamp - start.at > QUICK) return;
      const [dx, dy] = [e.changedTouches[0].clientX - start.x, e.changedTouches[0].clientY - start.y];
      if (Math.abs(dx) > FAR && Math.abs(dx) > 2 * Math.abs(dy)) onStep(dx < 0 ? 1 : -1);
    },
  };
}
