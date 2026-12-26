import { useLayoutEffect, useRef, useState } from 'react';

/**
 * Current size of an element in pixels, plus the size of 1rem: the whole interface scales with the window,
 * so anything drawn in pixels has to follow.
 */
export function useSize() {
  const ref = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0, rem: 16 });
  useLayoutEffect(() => {
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = ref.current;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      setSize((old) => (old.width === width && old.height === height && old.rem === rem ? old : { width, height, rem }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, size];
}
