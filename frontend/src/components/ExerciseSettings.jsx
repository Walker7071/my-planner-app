import { useState } from 'react';
import { api, useAction, useSettings } from '../lib/api';
import { countKey, countOf } from '../lib/fitness';
import { fmt } from '../lib/format';
import { STEPS, stepKey, stepOf } from '../lib/progress';
import { Button, Modal, Select, Switch } from './ui';

/**
 * Said once for an exercise: whether what is written down is only half of what was lifted, and by how much its weight can go up.
 * `set` is one of its sets, as an example; `onChange` gets the settings before and after a change.
 */
export default function ExerciseSettings({ exercise, set, onChange, onClose }) {
  const settings = useSettings();
  const save = useAction((values) => api('settings', { method: 'PUT', body: values }), ['settings']);
  const [changed, setChanged] = useState({}); // shown at once, without waiting for the answer
  const now = { ...settings, ...changed };
  const { side, hands, times } = countOf(exercise, now);
  const change = (values) => {
    setChanged({ ...changed, ...values });
    onChange?.(now, { ...now, ...values });
    save.mutate(values, { onError: () => setChanged(changed) });
  };
  const count = (next) => {
    const words = { side, hands, ...next };
    change({ [countKey(exercise)]: Object.keys(words).filter((k) => words[k]).join(' ') || 'once' });
  };
  const weight = set?.weight || 20;
  const reps = set?.reps || 10;
  const kg = (value) => `${fmt(value, 2)} kg`;
  return (
    <Modal title={exercise} onClose={onClose}>
      <Switch label="One side at a time" hint="The reps you write down are for one arm or leg, and the other one does the same." checked={side} onChange={(e) => count({ side: e.target.checked })} />
      <Switch label="A dumbbell in each hand" hint="The weight you write down is that of one dumbbell." checked={hands} onChange={(e) => count({ hands: e.target.checked })} />
      <p className="muted small" aria-live="polite">A set of {kg(weight)} × {fmt(reps)} counts as <b>{fmt(weight * reps * times)} kg</b> lifted, also in the workouts you have already saved. Records stay as they are.</p>
      <div className="step-choice">
        <Select label="The weight goes up by" value={now[stepKey(exercise)] ?? ''} onChange={(e) => change({ [stepKey(exercise)]: e.target.value })}
          options={[{ id: '', label: `Automatic (${kg(stepOf(exercise, weight, { ...now, [stepKey(exercise)]: '' }))})` }, ...STEPS.map((step) => ({ id: String(step), label: kg(step) }))]}
          hint={`What your dumbbells, plates or machine allow. After ${kg(weight)} comes ${kg(weight + stepOf(exercise, weight, now))}.`} />
      </div>
      <div className="form-actions entry-actions"><Button primary onClick={onClose}>Done</Button></div>
    </Modal>
  );
}
