import { useState } from 'react';
import { Check, Flame, Plus, Target } from 'lucide-react';
import { Chart } from '../components/charts';
import { HabitForm } from '../components/forms';
import { Button, Empty, Modal, PageHead, Panel, RowActions } from '../components/ui';
import { api, useAction, useList, useRemove } from '../lib/api';
import { formatDay, lastDays, lastWeeks, today, weekDays, weekStart } from '../lib/dates';
import { dayStreak, weekStreak } from '../lib/fitness';
import { fmt, sum } from '../lib/format';
import { toneIn } from '../lib/modules';
import { dayWord } from '../lib/study';
import { useSize } from '../lib/useSize';

export default function HabitsPage() {
  const habits = useList('habits');
  const remove = useRemove('habits');
  const toggle = useAction(({ habit, day }) => api(`habits/${habit.id}/days/${day}`, { method: 'POST' }), ['habits']);
  const [editing, setEditing] = useState(null);
  // As many days of history as fit next to the names and the figures.
  const [ref, { width, rem }] = useSize();
  const days = lastDays(Math.max(7, Math.min(60, Math.floor((width / rem - 24) / 1.9))));
  const week = weekDays(today());

  return (
    <div className="page">
      <PageHead title="Habits"><Button primary onClick={() => setEditing({})}><Plus />Habit</Button></PageHead>
      <Panel>
        <div ref={ref}>
        {!habits.length ? <Empty action={<Button onClick={() => setEditing({})}>Add habit</Button>}>Start with one small habit, such as stretching or reading.</Empty> : (
          <div className="table-wrap">
            <table className="habits">
              <thead>
                <tr>
                  <th>Habit</th>
                  {days.map((d) => <th key={d} className={d === today() ? 'today' : undefined}><small>{formatDay(d, { weekday: 'narrow' })}</small>{Number(d.slice(8))}</th>)}
                  <th>Week</th><th>Streak</th><th><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {habits.map((h) => {
                  const daily = h.weeklyTarget === 7;
                  const streak = daily ? dayStreak(h.days, today()) : weekStreak(h.days, h.weeklyTarget, today());
                  return (
                    <tr key={h.id} data-tone={toneIn(habits, h)}>
                      <th scope="row"><i className="swatch" />{h.name}</th>
                      {days.map((d) => (
                        <td key={d}>
                          <button type="button" className="tick" role="checkbox" aria-checked={h.days.includes(d)} aria-label={`${h.name}, ${formatDay(d)}`} onClick={() => toggle.mutate({ habit: h, day: d })}>
                            {h.days.includes(d) && <Check />}
                          </button>
                        </td>
                      ))}
                      <td className="number">{h.days.filter((d) => week.includes(d)).length}/{h.weeklyTarget}</td>
                      <td className="number">{streak > 0 && <Flame aria-hidden="true" />}{streak} {daily ? dayWord(streak) : streak === 1 ? 'week' : 'weeks'}</td>
                      <td><RowActions name={h.name} onEdit={() => setEditing(h)}
                        onDelete={() => window.confirm('Delete the habit with its whole history?') && remove.mutate({ item: h, undo: false })} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        </div>
      </Panel>
      {habits.length > 0 && (
        <Chart className="grow" title="Share of the weekly targets met" icon={Target} limit={100} format={(v) => `${fmt(v)}%`} series={[{ key: 'value', name: 'met' }]}
          data={lastWeeks(26).map((monday) => ({ label: formatDay(monday), value: metIn(monday, habits) }))} />
      )}
      {editing && <Modal title={editing.id ? 'Habit' : 'New habit'} onClose={() => setEditing(null)}><HabitForm habit={editing.id ? editing : undefined} onDone={() => setEditing(null)} /></Modal>}
    </div>
  );
}

/** Extra repetitions of one habit do not make up for another that was skipped. */
const metIn = (monday, habits) =>
  (sum(habits, (h) => Math.min(h.weeklyTarget, h.days.filter((d) => weekStart(d) === monday).length)) / sum(habits, (h) => h.weeklyTarget)) * 100;
