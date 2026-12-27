import { Check, Circle } from 'lucide-react';
import { useList, useToggleHabit } from '../lib/api';
import { toneIn } from '../lib/modules';

/** One tap marks a habit as done on the given day. */
export default function HabitTicks({ day }) {
  const habits = useList('habits');
  const toggle = useToggleHabit();
  return (
    <div className="chips" role="group" aria-label="Habits">
      {habits.map((h) => {
        const done = h.days.includes(day);
        const Icon = done ? Check : Circle;
        return (
          <button key={h.id} type="button" className="chip" data-tone={toneIn(habits, h)} aria-pressed={done} onClick={() => toggle.mutate({ habit: h, day })}>
            <Icon aria-hidden="true" />{h.name}
          </button>
        );
      })}
    </div>
  );
}
