import { useCallback, useEffect, useState } from 'react';
import { useSave } from '../lib/api';
import { chime } from '../lib/chime';
import { nowLocal } from '../lib/dates';
import { FOCUS_PRESETS, FocusContext } from '../lib/focus';
import { toast } from '../lib/toast';

/** The timer lives above the pages, so it keeps running while the user moves around the app. */
export function FocusProvider({ children }) {
  const { mutate: saveSession } = useSave('focus');
  const [preset, setPreset] = useState(FOCUS_PRESETS[0]);
  const [mode, setMode] = useState('work');
  const [left, setLeft] = useState(FOCUS_PRESETS[0].work * 60);
  const [endsAt, setEndsAt] = useState(null);
  const [taskTitle, setTaskTitle] = useState('');

  const reset = useCallback((nextMode, nextPreset) => {
    setMode(nextMode);
    setPreset(nextPreset);
    setLeft(nextPreset[nextMode] * 60);
    setEndsAt(null);
  }, []);

  useEffect(() => {
    if (!endsAt) return undefined;
    // Counts towards a fixed moment, so a throttled background tab does not make it late.
    const tick = setInterval(() => {
      const seconds = Math.ceil((endsAt - Date.now()) / 1000);
      if (seconds > 0) {
        setLeft(seconds);
        return;
      }
      chime();
      if (mode === 'work') {
        saveSession({ finishedAt: nowLocal(), minutes: preset.work, taskTitle: taskTitle || null });
        toast('Focus finished. Time for a break.');
        reset('rest', preset);
      } else {
        toast('Break finished.');
        reset('work', preset);
      }
    }, 250);
    return () => clearInterval(tick);
  }, [endsAt, mode, preset, taskTitle, saveSession, reset]);

  const value = {
    preset, mode, left, taskTitle, setTaskTitle,
    running: endsAt !== null,
    start: () => setEndsAt(Date.now() + left * 1000),
    pause: () => setEndsAt(null),
    reset: () => reset(mode, preset),
    setMode: (m) => reset(m, preset),
    setPreset: (p) => reset('work', p),
  };
  return <FocusContext value={value}>{children}</FocusContext>;
}
