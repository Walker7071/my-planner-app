import { useState } from 'react';
import { CalendarClock, CircleAlert, CircleCheck, CircleDashed, Inbox, LoaderCircle, Plus, Sun } from 'lucide-react';
import { TaskForm } from '../components/forms';
import TaskRow from '../components/TaskRow';
import { Button, Empty, Modal, PageHead, Panel, Segmented, Tile } from '../components/ui';
import { useList } from '../lib/api';
import { CATEGORIES, PRIORITIES, STATUSES } from '../lib/catalog';
import { formatDay, timeOf, today } from '../lib/dates';
import { byUrgency, dayOfTask, isLate, useSetStatus } from '../lib/tasks';

export default function TasksPage() {
  const tasks = useList('tasks');
  const [view, setView] = useState(() => localStorage.getItem('tasksView') ?? 'list');
  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState('');
  const [editing, setEditing] = useState(null);
  const shown = tasks.filter((x) => (!category || x.category === category) && (!priority || x.priority === priority));
  const View = view === 'board' ? Board : List;

  return (
    <div className="page fit">
      <PageHead title="Tasks">
        <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <select aria-label="Priority" value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="">Any priority</option>{PRIORITIES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
        <Segmented label="View" value={view} onChange={(v) => { setView(v); localStorage.setItem('tasksView', v); }} options={[{ id: 'list', label: 'List' }, { id: 'board', label: 'Board' }]} />
        <Button primary onClick={() => setEditing({})}><Plus />Task</Button>
      </PageHead>
      {shown.length ? <View tasks={shown} onEdit={setEditing} /> : (
        <Panel className="grow"><Empty>{tasks.length ? 'No task matches the filters.' : 'No tasks yet. Add the first one with the button above.'}</Empty></Panel>
      )}
      {editing && (
        <Modal title={editing.id ? 'Task' : 'New task'} onClose={() => setEditing(null)}>
          <TaskForm task={editing.id ? editing : undefined} onDone={() => setEditing(null)} />
        </Modal>
      )}
    </div>
  );
}

function List({ tasks, onEdit }) {
  const [all, setAll] = useState(false);
  const open = tasks.filter((x) => x.status !== 'DONE').sort(byUrgency);
  const done = tasks.filter((x) => x.status === 'DONE').sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''));
  const before = (x) => dayOfTask(x) !== null && dayOfTask(x) < today();
  const groups = [
    { title: 'Overdue', icon: CircleAlert, tone: 'red', list: open.filter(before) },
    { title: 'Today', icon: Sun, tone: 'blue', list: open.filter((x) => dayOfTask(x) === today()) },
    { title: 'Upcoming', icon: CalendarClock, tone: 'indigo', list: open.filter((x) => dayOfTask(x) > today()) },
    { title: 'No date', icon: Inbox, tone: 'gray', list: open.filter((x) => !dayOfTask(x)) },
    { title: 'Done', icon: CircleCheck, tone: 'green', list: all ? done : done.slice(0, 5), more: !all && done.length > 5 },
  ];
  return <div className="lists grow">{groups.filter((g) => g.list.length).map((g) => (
    <Panel key={g.title} title={g.title} icon={g.icon} tone={g.tone} action={<span className="count">{g.more ? done.length : g.list.length}</span>}>
      <ul className="rows">{g.list.map((x) => <TaskRow key={x.id} task={x} onEdit={onEdit} />)}</ul>
      {g.more && <Button quiet onClick={() => setAll(true)}>Show all done</Button>}
    </Panel>
  ))}</div>;
}

const STATUS_ICONS = { TODO: CircleDashed, IN_PROGRESS: LoaderCircle, DONE: CircleCheck };

function Board({ tasks, onEdit }) {
  const setStatus = useSetStatus();
  const [over, setOver] = useState(null);
  const drop = (e, status) => {
    e.preventDefault();
    setOver(null);
    const task = tasks.find((x) => String(x.id) === e.dataTransfer.getData('text/plain'));
    if (task && task.status !== status) setStatus(task, status);
  };
  return (
    <div className="board grow">
      {STATUSES.map(({ id, label, tone }) => {
        const list = tasks.filter((x) => x.status === id).sort(byUrgency);
        return (
          <section key={id} data-tone={tone} className={over === id ? 'panel over' : 'panel'} onDrop={(e) => drop(e, id)}
            onDragOver={(e) => { e.preventDefault(); setOver(id); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(null); }}>
            <div className="panel-head"><Tile icon={STATUS_ICONS[id]} /><h2>{label}</h2><span className="count">{list.length}</span></div>
            <div className="panel-body">
            {list.slice(0, 50).map((x) => (
              <article key={x.id} className="tile-card" draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', String(x.id))}>
                <button type="button" className="tile-title" onClick={() => onEdit(x)}>{x.title}</button>
                <div className="task-meta">
                  {x.dueDate && <span className={isLate(x) ? 'late' : undefined}>{formatDay(x.dueDate)} {timeOf(x.dueDate)}</span>}
                  <span className="tag" data-tone={CATEGORIES.find((c) => c.id === x.category)?.tone ?? 'gray'}>{x.category ?? 'Other'}</span>
                </div>
                <select aria-label={`Status: ${x.title}`} value={x.status} onChange={(e) => setStatus(x, e.target.value)}>
                  {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
              </article>
            ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
