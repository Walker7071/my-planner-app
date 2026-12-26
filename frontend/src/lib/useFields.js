import { useState } from 'react';

/** Form state: `field('name')` returns the props an input needs. */
export function useFields(initial) {
  const [values, setValues] = useState(initial);
  const set = (changes) => setValues((old) => ({ ...old, ...changes }));
  const field = (name) => ({ name, value: values[name] ?? '', onChange: (e) => set({ [name]: e.target.value }) });
  return { values, set, field };
}
