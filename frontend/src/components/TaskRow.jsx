import { Check, Flag, Repeat } from 'lucide-react';
import { useRemove } from '../lib/api';
import { CATEGORIES } from '../lib/catalog';
import { formatDay, timeOf, today } from '../lib/dates';
import { repeats } from '../lib/repeat';
import { dayOfTask, isLate, useSetStatus } from '../lib/tasks';
import { RowActions } from './ui';

/** `onDelete` takes the place of deleting the task for good, with `deleteLabel` to say what it does. */
export default function TaskRow({ task, onEdit, onDelete, deleteLabel, showDay = true }) {
  const setStatus = useSetStatus();
  const remove = useRemove('tasks');
  const done = task.status === 'DONE';
  const day = dayOfTask(task);
  const when = [showDay && day && (day === today() ? 'today' : formatDay(day)), timeOf(task.dueDate)].filter(Boolean).join(', ');
  return (
    <li className={done ? 'task done' : 'task'}>
      <button type="button" className="tick" role="checkbox" aria-checked={done} aria-label={task.title} onClick={() => setStatus(task, done ? 'TODO' : 'DONE')}>
        {done && <Check />}
      </button>
      <div className="task-text">
        <span className="task-title">{task.title}</span>
        <span className="task-meta">
          {task.priority === 'HIGH' && !done && <span className="flag"><Flag aria-hidden="true" />Important</span>}
          {when && <span className={isLate(task) ? 'late' : undefined}>{when}{isLate(task) && ` · overdue`}</span>}
          {task.status === 'IN_PROGRESS' && <span className="tag" data-tone="yellow">In progress</span>}
          {task.category && task.category !== 'Other' && <span className="tag" data-tone={CATEGORIES.find((c) => c.id === task.category)?.tone}>{task.category}</span>}
          {repeats(task) && <Repeat aria-label="Repeats" />}
        </span>
        {task.description && <span className="task-note">{task.description}</span>}
      </div>
      <RowActions name={task.title} onEdit={() => onEdit(task)} onDelete={onDelete ?? (() => remove.mutate({ item: task }))} deleteLabel={deleteLabel} />
    </li>
  );
}
