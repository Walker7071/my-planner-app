import { useState } from 'react';
import { useSave, useWeights } from '../lib/api';
import { num } from '../lib/format';
import { toast } from '../lib/toast';
import { Button } from './ui';

/** One field to write down the weight of a day; writing again corrects it. */
export default function WeightLog({ day }) {
  const known = useWeights().find((w) => w.date === day);
  return <LogForm key={`${day}/${known?.weight}`} day={day} known={known} />;
}

function LogForm({ day, known }) {
  const save = useSave('body');
  const [text, setText] = useState(known ? String(known.weight) : '');
  const weight = num(text);
  const submit = (e) => {
    e.preventDefault();
    if (!isWeight(weight)) return toast('Enter the weight in kilograms, for example 81.4.', { error: true });
    return save.mutate({ id: known?.id, date: day, weight }, { onSuccess: () => toast('Weight saved') });
  };
  return (
    <form className="weight-log" onSubmit={submit}>
      <input inputMode="decimal" autoComplete="off" aria-label="Weight in kilograms" placeholder="00.0" value={text} onChange={(e) => setText(e.target.value)} />
      <span>kg</span>
      <Button primary type="submit" disabled={save.isPending || weight === null || weight === known?.weight}>{known ? 'Correct' : 'Save'}</Button>
    </form>
  );
}

const isWeight = (kg) => kg >= 20 && kg <= 400;
