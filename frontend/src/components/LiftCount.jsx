import { useState } from 'react';
import { api, useAction, useSettings } from '../lib/api';
import { countKey, countOf } from '../lib/fitness';
import { fmt } from '../lib/format';
import { Button, Modal, Switch } from './ui';

/** Says once for an exercise whether what is written down is only half of what was lifted. `set` is one of its sets, as an example. */
export default function LiftCount({ exercise, set, onClose }) {
  const settings = useSettings();
  const save = useAction((values) => api('settings', { method: 'PUT', body: values }), ['settings']);
  const key = countKey(exercise);
  const [saved, setSaved] = useState(settings[key]); // shown at once, without waiting for the answer
  const { side, hands, times } = countOf(exercise, { [key]: saved });
  const change = (next) => {
    const now = { side, hands, ...next };
    const value = Object.keys(now).filter((k) => now[k]).join(' ') || 'once';
    setSaved(value);
    save.mutate({ [key]: value }, { onError: () => setSaved(saved) });
  };
  const weight = set?.weight || 20;
  const reps = set?.reps || 10;
  return (
    <Modal title={exercise} onClose={onClose}>
      <Switch label="One side at a time" hint="The reps you write down are for one arm or leg, and the other one does the same." checked={side} onChange={(e) => change({ side: e.target.checked })} />
      <Switch label="A dumbbell in each hand" hint="The weight you write down is that of one dumbbell." checked={hands} onChange={(e) => change({ hands: e.target.checked })} />
      <p aria-live="polite">A set of {fmt(weight, 2)} kg × {fmt(reps)} counts as <b>{fmt(weight * reps * times)} kg</b>.</p>
      <p className="muted small">This changes only the kilograms lifted, also in the workouts you have already saved. Records and the weight for today stay as they are.</p>
      <div className="form-actions entry-actions"><Button primary onClick={onClose}>Done</Button></div>
    </Modal>
  );
}
