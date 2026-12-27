import { useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarDays, CornerDownLeft, NotebookPen, Pencil, Search } from 'lucide-react';
import { useList, useRemove, useSave } from '../lib/api';
import { formatPast, today } from '../lib/dates';
import { ACTIVITY_ICONS, MODULES, activityTone } from '../lib/modules';
import { describe, readCommand, sayDay, taskFrom } from '../lib/quickText';
import { plain, search } from '../lib/search';
import { discardLabel, minuteNow } from '../lib/schedule';
import { toast } from '../lib/toast';
import { useDiscard } from '../lib/useDiscard';
import { TaskForm } from './forms';
import { CourseForm, ExamForm } from './studyForms';
import { Modal, Tile } from './ui';
import Understood from './Understood';

const EXAMPLES = ['Buy groceries tomorrow 17:00 for 45 min', 'exam Databases 9 Jan 9:00', 'Read for 20 min every day #home', '81.4 kg'];

/** How a hit looks: its icon and tone, and what kind of thing it is. */
const LOOKS = {
  task: () => [MODULES.plan.icon, 'blue', 'Task'],
  exam: () => [MODULES.study.icon, 'red', 'Exam'],
  course: () => [MODULES.study.icon, 'purple', 'Subject'],
  plan: () => [MODULES.gym.icon, 'orange', 'Gym plan'],
  workout: () => [MODULES.gym.icon, 'orange', 'Workout'],
  activity: (a) => [ACTIVITY_ICONS[a.type], activityTone(a.type), 'Activity'],
  habit: () => [MODULES.mind.icon, 'pink', 'Habit'],
  note: () => [NotebookPen, 'red', 'Note of the day'],
  page: (p) => [p.icon, p.tone, 'Page'],
};

/** One field for finding anything and for adding a task, an exam or the weight of today, from the keyboard alone. */
export default function Palette({ pages, onClose }) {
  const navigate = useNavigate();
  const id = useId();
  const [text, setText] = useState('');
  const [chosen, setChosen] = useState(0);
  const [form, setForm] = useState(null); // { task } or { preset } or { exam } or { course }
  const lists = {
    pages, tasks: useList('tasks'), exams: useList('exams'), courses: useList('courses'), plans: useList('workout-plans'), workouts: useList('workouts'),
    activities: useList('activities'), habits: useList('habits'), days: useList('days'),
  };
  const body = useList('body');
  const save = { tasks: useSave('tasks'), exams: useSave('exams'), body: useSave('body') };
  const { mutate: remove } = useRemove();
  const discard = useDiscard();
  const busy = Object.values(save).some((s) => s.isPending);

  const go = (path) => { navigate(path); onClose(); };
  const store = (list, item, message, undo = true) => save[list].mutate(item, { onSuccess: (saved) => {
    toast(message, undo ? { action: 'Undo', onAction: () => remove({ item: saved, list, undo: false }) } : undefined);
    onClose();
  } });

  const commandOption = (c) => {
    if (c.kind === 'day') return [{ key: 'day', icon: CalendarDays, tone: 'yellow', title: `Open ${sayDay(c.date)}`, run: () => go(`/?day=${c.date}`) }];
    if (c.kind === 'weight') {
      const known = body.find((m) => m.date === c.date);
      const action = known?.weight ? `Correct the weight of today from ${known.weight} to ${c.weight} kg` : `Write down ${c.weight} kg for today`;
      return [{ key: 'weight', icon: MODULES.body.icon, tone: 'cyan', title: action, run: () => store('body', { id: known?.id, date: c.date, weight: c.weight }, 'Weight saved', !known) }];
    }
    const parts = describe({ ...c, date: c.date ?? today() });
    const when = [sayDay(c.date ?? today()), c.time].filter(Boolean).join(', ');
    if (c.kind === 'exam') {
      const course = lists.courses.find((x) => !x.archived && plain(x.name) === plain(c.title));
      const exam = { title: course?.name ?? c.title, kind: c.examKind, courseId: course?.id ?? null, room: null, notes: null, startsAt: `${c.date}T${c.time ?? '00:00'}:00` };
      return [{ key: 'exam', icon: MODULES.study.icon, tone: 'red', title: `Add ${c.examKind.toLowerCase()}: ${exam.title}`, parts: describe({ date: c.date, time: c.time }), run: () => store('exams', exam, `Added: ${exam.title}, ${when}`) }];
    }
    return [
      { key: 'task', icon: MODULES.plan.icon, tone: 'blue', title: `Add task: ${c.title}`, parts, run: () => store('tasks', taskFrom(c, today()), `Added: ${c.title}, ${when}`) },
      { key: 'more', icon: Pencil, tone: 'gray', title: 'Add with more details', quiet: true, run: () => setForm({ preset: { title: c.title, date: c.date ?? today(), time: c.time ?? '', durationMin: c.durationMin ?? '', ...(c.repeat && { repeat: c.repeat }), ...(c.category && { category: c.category }), ...(c.priority && { priority: c.priority }) } }) },
    ];
  };
  const hitOption = ({ kind, item, title, day, old }) => {
    const [icon, tone, what] = LOOKS[kind](item);
    const detail = [what, kind === 'task' && item.status === 'DONE' ? 'done' : day && (old ? formatPast(day) : sayDay(day)), kind === 'course' && item.lecturer].filter(Boolean).join(', ');
    const run = {
      page: () => go(item.path), task: () => setForm({ task: item }), exam: () => setForm({ exam: item }), course: () => setForm({ course: item }),
      plan: () => go('/training'), habit: () => go('/habits'),
    }[kind] ?? (() => go(`/?day=${day}`));
    return { key: `${kind}${item.id ?? item.path ?? day}`, icon, tone, title, detail, run };
  };

  const commands = readCommand(text, today(), minuteNow());
  const hits = search(text, lists, today()).map(hitOption);
  const adding = commands.flatMap(commandOption);
  // A line with a day or an hour in it is meant to be added; a mere word is looked for first.
  const options = commands.some((c) => c.kind !== 'task' || c.understood) ? [...adding, ...hits] : [...hits, ...adding];
  const active = Math.min(chosen, options.length - 1);

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (options.length) setChosen((active + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);
    } else if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (!busy) options[active]?.run();
    }
  };
  const type = (value) => { setText(value); setChosen(0); };

  if (form) {
    const removal = (kind, item) => ({ deleteLabel: discardLabel({ kind, item }), onDelete: () => { discard({ kind, item, title: item.title }); onClose(); } });
    return (
      <Modal wide={Boolean(form.course)} title={form.course?.name ?? form.exam?.title ?? (form.task ? 'Task' : 'New task')} onClose={onClose}>
        {form.course ? <CourseForm course={form.course} onDone={onClose} /> : form.exam ? <ExamForm exam={form.exam} onDone={onClose} removal={removal('exam', form.exam)} /> : <TaskForm task={form.task} preset={form.preset} onDone={onClose} removal={form.task && removal('task', form.task)} />}
      </Modal>
    );
  }
  return (
    <Modal bare title="Find or add" onClose={onClose}>
      <div className="palette-field">
        <Search aria-hidden="true" />
        <input data-first role="combobox" aria-expanded={options.length > 0} aria-controls={`${id}list`} aria-activedescendant={options.length ? `${id}${active}` : undefined} aria-autocomplete="list" aria-label="Find or add"
          placeholder="Find anything, or type something to add" autoComplete="off" spellCheck="false" maxLength={255} value={text} onChange={(e) => type(e.target.value)} onKeyDown={onKeyDown} />
      </div>
      {options.length > 0 && (
        <ul className="palette-list" id={`${id}list`} role="listbox" aria-label="Results">
          {options.map((o, i) => (
            <li key={o.key} id={`${id}${i}`} role="option" aria-selected={i === active} ref={i === active ? (el) => el?.scrollIntoView({ block: 'nearest' }) : undefined}
              onMouseMove={() => i !== active && setChosen(i)} onClick={() => !busy && o.run()}>
              <Tile icon={o.icon} tone={o.tone} /><span className="palette-title" data-tone={o.tone}>{o.title}{o.parts && <Understood parts={o.parts} />}</span>
              {o.detail && <small>{o.detail}</small>}
              {i === active && <CornerDownLeft aria-hidden="true" />}
            </li>
          ))}
        </ul>
      )}
      {!text.trim() && (
        <div className="palette-help">
          <p className="muted">Days, hours, lengths and rhythms are understood. Try one:</p>
          {EXAMPLES.map((e) => <button key={e} type="button" onClick={(ev) => { type(e); ev.currentTarget.closest('dialog').querySelector('input').focus(); }}><ArrowRight aria-hidden="true" />{e}</button>)}
        </div>
      )}
      {text.trim().length > 0 && !options.length && <p className="muted palette-help">Nothing found.</p>}
    </Modal>
  );
}
