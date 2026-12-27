import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { api, useAction, useList, useSave, useSettings } from '../lib/api';
import { formatDay, timeOf, today, weekDays, weekdayOf } from '../lib/dates';
import { fmtGrade, num } from '../lib/format';
import { CLASS_KINDS, EXAM_KINDS, GRADES, WEEK_KINDS, minutesOf } from '../lib/study';
import { toast } from '../lib/toast';
import { useFields } from '../lib/useFields';
import { Button, Field, FormActions, IconButton, NumberField, Select } from './ui';

/** A list edited row by row inside a form. */
function useRows(initial, empty) {
  const [rows, setRows] = useState(initial);
  return {
    rows,
    add: () => setRows([...rows, { ...empty }]),
    remove: (index) => setRows(rows.filter((_, i) => i !== index)),
    field: (index, name) => ({ value: rows[index][name] ?? '', onChange: (e) => setRows(rows.map((r, i) => (i === index ? { ...r, [name]: e.target.value } : r))) }),
  };
}

export function CourseForm({ course, onDone }) {
  const save = useSave('courses');
  const { values: v, set, field } = useFields({ name: '', lecturer: '', ects: '', finalGrade: '', absenceLimit: '', absences: 0, archived: false, ...course });
  // An imported subject has a class for every single date. They start folded, so that they do not bury the rest.
  const fold = (course?.classes ?? []).filter((c) => c.weeks === 'ONCE').length > 4;
  const classes = useRows((course?.classes ?? []).map((c) => ({ ...c, startsAt: c.startsAt.slice(0, 5), endsAt: c.endsAt.slice(0, 5), folded: fold && c.weeks === 'ONCE' })),
    { weekday: 1, startsAt: '08:00', endsAt: '09:30', kind: 'LECTURE', weeks: 'ALL', room: '' });
  const cancelled = useRows(course?.cancelled ?? []);
  const grades = useRows(course?.grades ?? [], { title: '', grade: 4, weight: 1 });

  const submit = (e) => {
    e.preventDefault();
    if (classes.rows.some((c) => minutesOf(c.endsAt) <= minutesOf(c.startsAt))) return toast('A class must end later than it starts.', { error: true });
    return save.mutate({
      id: course?.id, name: v.name.trim(), lecturer: v.lecturer || null, ects: num(v.ects), finalGrade: num(v.finalGrade), absences: v.absences, absenceLimit: num(v.absenceLimit), archived: v.archived,
      classes: classes.rows.map(({ startsAt, endsAt, kind, weeks, ...c }) => ({
        startsAt, endsAt, kind, weeks, room: c.room || null, ...(weeks === 'ONCE' ? { date: c.date, weekday: weekdayOf(c.date) } : { date: null, weekday: Number(c.weekday) }),
      })),
      cancelled: cancelled.rows,
      grades: grades.rows.filter((g) => g.title.trim()).map((g) => ({ title: g.title.trim(), grade: num(g.grade), weight: num(g.weight) || 1 })),
    }, { onSuccess: () => { toast('Saved'); onDone(); } });
  };
  const days = weekDays(today());
  const classRow = (c, i) => (
    <div key={i} className="class-row">
      {c.weeks === 'ONCE' ? <Field label="Day" type="date" required {...classes.field(i, 'date')} />
        : <Field as="select" label="Day" {...classes.field(i, 'weekday')}>{days.map((d, n) => <option key={d} value={n + 1}>{formatDay(d, { weekday: 'long' })}</option>)}</Field>}
      <Field label="From" type="time" required {...classes.field(i, 'startsAt')} />
      <Field label="To" type="time" required {...classes.field(i, 'endsAt')} />
      <Select label="Type" options={CLASS_KINDS} {...classes.field(i, 'kind')} />
      <Select label="Weeks" options={WEEK_KINDS} {...classes.field(i, 'weeks')} />
      <Field label="Room" maxLength={255} {...classes.field(i, 'room')} />
      <IconButton icon={X} label={`Delete class ${i + 1}`} onClick={() => classes.remove(i)} />
    </div>
  );
  const folded = classes.rows.filter((c) => c.folded).length;
  return (
    <form className="form" onSubmit={submit}>
      <Field wide label="Subject" required maxLength={255} data-first {...field('name')} />
      <Field label="Lecturer" maxLength={255} {...field('lecturer')} />
      <NumberField label="ECTS" pattern="[0-9]*" {...field('ects')} />
      <NumberField label="Allowed absences" pattern="[0-9]*" {...field('absenceLimit')} />
      <Field as="select" label="Final grade" {...field('finalGrade')}><option value="">Not yet</option>{GRADES.map((g) => <option key={g} value={g}>{fmtGrade(g)}</option>)}</Field>
      <h3 className="wide">Classes</h3>
      <div className="wide row-list">
        {folded > 0 && (
          <details className="folded">
            <summary>Classes on single dates: {folded}</summary>
            <div className="row-list">{classes.rows.map((c, i) => c.folded && classRow(c, i))}</div>
          </details>
        )}
        {classes.rows.map((c, i) => !c.folded && classRow(c, i))}
        <Button quiet onClick={classes.add}><Plus />Add class</Button>
        {cancelled.rows.map((c, i) => (
          <p key={`${c.date}${c.startsAt}`} className="cancelled-class"><span>Cancelled: {formatDay(c.date, { weekday: 'short', day: 'numeric', month: 'short' })}, {c.startsAt.slice(0, 5)}</span><Button quiet onClick={() => cancelled.remove(i)}>Bring back</Button></p>
        ))}
      </div>
      <h3 className="wide">Partial grades</h3>
      <div className="wide row-list">
        {grades.rows.map((g, i) => (
          <div key={i} className="grade-row">
            <Field label="What for" maxLength={255} {...grades.field(i, 'title')} />
            <Field as="select" label="Grade" {...grades.field(i, 'grade')}>{GRADES.map((x) => <option key={x} value={x}>{fmtGrade(x)}</option>)}</Field>
            <NumberField label="Weight" {...grades.field(i, 'weight')} />
            <IconButton icon={X} label={`Delete grade ${i + 1}`} onClick={() => grades.remove(i)} />
          </div>
        ))}
        <Button quiet onClick={grades.add}><Plus />Add grade</Button>
      </div>
      <label className="check wide"><input type="checkbox" checked={v.archived} onChange={(e) => set({ archived: e.target.checked })} />Finished, hide from the timetable</label>
      <FormActions onCancel={onDone} busy={save.isPending} />
    </form>
  );
}

export function ExamForm({ exam, date, onDone, removal }) {
  const save = useSave('exams');
  const courses = useList('courses').filter((c) => !c.archived || c.id === exam?.courseId);
  const { values: v, field } = useFields({
    title: '', kind: 'EXAM', courseId: '', room: '', notes: '', ...exam,
    date: exam?.startsAt.slice(0, 10) ?? date ?? today(), time: exam ? timeOf(exam.startsAt) : '',
  });
  const submit = (e) => {
    e.preventDefault();
    const course = courses.find((c) => String(c.id) === String(v.courseId));
    const title = v.title.trim() || course?.name;
    if (!title) return toast('Choose a subject or enter a topic.', { error: true });
    return save.mutate({
      id: exam?.id, title, kind: v.kind, courseId: course?.id ?? null, room: v.room || null, notes: v.notes || null, startsAt: `${v.date}T${v.time || '00:00'}:00`,
    }, { onSuccess: () => { toast('Saved'); onDone(); } });
  };
  return (
    <form className="form" onSubmit={submit}>
      <Select label="Type" options={EXAM_KINDS} {...field('kind')} />
      <Field as="select" label="Subject" {...field('courseId')}><option value="">–</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Field>
      <Field wide label="Topic" maxLength={255} {...field('title')} />
      <Field label="Day" type="date" required {...field('date')} />
      <Field label="Time" type="time" {...field('time')} />
      <Field wide label="Room" maxLength={255} {...field('room')} />
      <Field wide as="textarea" label="Scope and notes" rows={3} maxLength={4000} {...field('notes')} />
      <FormActions onCancel={onDone} busy={save.isPending} {...removal} />
    </form>
  );
}

export function SemesterForm({ onDone }) {
  const saved = useSettings();
  const save = useAction((values) => api('settings', { method: 'PUT', body: values }), ['settings']);
  const { values: v, field } = useFields({ semesterStart: saved.semesterStart, semesterEnd: saved.semesterEnd });
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); save.mutate({ semesterStart: v.semesterStart ?? '', semesterEnd: v.semesterEnd ?? '' }, { onSuccess: () => { toast('Saved'); onDone(); } }); }}>
      <Field label="First day of classes" type="date" {...field('semesterStart')} />
      <Field label="Last day of classes" type="date" min={v.semesterStart} {...field('semesterEnd')} />
      <p className="wide muted small">Odd and even weeks are counted from the first day. Week one is odd.</p>
      <FormActions onCancel={onDone} busy={save.isPending} />
    </form>
  );
}
