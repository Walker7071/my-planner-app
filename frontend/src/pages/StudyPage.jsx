import { useState } from 'react';
import { Award, BookOpen, CalendarClock, CalendarDays, ChevronLeft, ChevronRight, FileUp, GraduationCap, ListTodo, Minus, Plus, Sigma } from 'lucide-react';
import { CourseForm, ExamForm, SemesterForm } from '../components/studyForms';
import { TaskForm } from '../components/forms';
import TaskRow from '../components/TaskRow';
import TimetableImport from '../components/TimetableImport';
import { Button, Empty, IconButton, Modal, PageHead, Panel, RowActions, Stat, Stats } from '../components/ui';
import { useList, useRemove, useSave, useSettings } from '../lib/api';
import { addDays, daysBetween, formatDay, timeOf, today, weekDays } from '../lib/dates';
import { fmt, fmtGrade, sum } from '../lib/format';
import { CLASS_KINDS, EXAM_KINDS, classesOn, courseAverage, dayWord, ectsAverage, layoutDay, minutesOf, nextClassDay, weekNumber } from '../lib/study';
import { toneIn } from '../lib/modules';
import { byUrgency } from '../lib/tasks';

export default function StudyPage() {
  const courses = useList('courses');
  const exams = useList('exams');
  const tasks = useList('tasks').filter((x) => x.category === 'University' && x.status !== 'DONE').sort(byUrgency);
  const settings = useSettings();
  const [form, setForm] = useState(null); // { kind: 'course' | 'exam' | 'semester' | 'task' | 'import', item }
  const close = () => setForm(null);
  const active = courses.filter((c) => !c.archived);
  const past = courses.filter((c) => c.archived);
  const upcoming = exams.filter((e) => e.startsAt.slice(0, 10) >= today()).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const next = upcoming[0];
  const mean = ectsAverage(courses);

  return (
    <div className="page">
      <PageHead title="Studies">
        <Button onClick={() => setForm({ kind: 'import' })}><FileUp />Import timetable</Button>
        <Button onClick={() => setForm({ kind: 'semester' })}>Semester</Button>
        <Button onClick={() => setForm({ kind: 'exam' })}><Plus />Exam</Button>
        <Button primary onClick={() => setForm({ kind: 'course' })}><Plus />Subject</Button>
      </PageHead>
      <Stats>
          <Stat icon={CalendarClock} tone="red" label="Next exam or test" value={next ? daysBetween(today(), next.startsAt) : '–'} unit={next && dayWord(daysBetween(today(), next.startsAt))} note={next?.title} />
          <Stat icon={Sigma} label="Average weighted by ECTS" value={mean ? fmt(mean, 2) : '–'} />
          <Stat icon={Award} label="ECTS earned" value={sum(courses.filter((c) => c.finalGrade >= 3), (c) => c.ects)} unit={`/ ${sum(courses, (c) => c.ects)}`} />
          <Stat icon={BookOpen} label="Classes today" value={classesOn(today(), courses, settings).length} />
      </Stats>
      <div className="study grow">
        <Timetable courses={active} settings={settings} onPick={(item) => setForm({ kind: 'course', item })} onAdd={() => setForm({ kind: 'course' })} onImport={() => setForm({ kind: 'import' })} />
        <div className="stack">
          <Panel title="Subjects" icon={BookOpen}>
            {!active.length && <Empty>Add a subject together with its class times and grades.</Empty>}
            <ul className="rows">{active.map((c) => <CourseRow key={c.id} course={c} onEdit={() => setForm({ kind: 'course', item: c })} />)}</ul>
          </Panel>
          {past.length > 0 && <Panel title="Finished" icon={GraduationCap}><ul className="rows">{past.map((c) => <CourseRow key={c.id} course={c} onEdit={() => setForm({ kind: 'course', item: c })} />)}</ul></Panel>}
        </div>
        <div className="stack">
          <Panel title="Exams and deadlines" icon={CalendarClock} tone="red">
            {!upcoming.length && <Empty>No upcoming exams or tests.</Empty>}
            <ul className="rows">{upcoming.map((e) => <ExamRow key={e.id} exam={e} onEdit={() => setForm({ kind: 'exam', item: e })} />)}</ul>
          </Panel>
          <Panel title="To do for university" icon={ListTodo} tone="blue" action={<IconButton icon={Plus} label="Add task" onClick={() => setForm({ kind: 'task' })} />}>
            {!tasks.length && <Empty>Tasks in the University category appear here.</Empty>}
            <ul className="rows">{tasks.map((x) => <TaskRow key={x.id} task={x} onEdit={(item) => setForm({ kind: 'task', item })} />)}</ul>
          </Panel>
        </div>
      </div>
      {form?.kind === 'course' && <Modal wide title={form.item ? form.item.name : 'New subject'} onClose={close}><CourseForm course={form.item} onDone={close} /></Modal>}
      {form?.kind === 'exam' && <Modal title={form.item ? form.item.title : 'New exam or deadline'} onClose={close}><ExamForm exam={form.item} onDone={close} /></Modal>}
      {form?.kind === 'import' && <Modal title="Import timetable" onClose={close}><TimetableImport onDone={close} /></Modal>}
      {form?.kind === 'semester' && <Modal title="Semester" onClose={close}><SemesterForm onDone={close} /></Modal>}
      {form?.kind === 'task' && <Modal title="Task" onClose={close}><TaskForm task={form.item} category="University" onDone={close} /></Modal>}
    </div>
  );
}

function Timetable({ courses, settings, onPick, onAdd, onImport }) {
  const every = useList('courses');
  const [day, setDay] = useState(today);
  const byDay = weekDays(day).map((d) => ({ day: d, slots: layoutDay(classesOn(d, courses, settings)) }));
  // The weekend takes space only when there is something on it.
  const shown = byDay.filter((d, i) => i < 5 || d.slots.length || courses.some((c) => c.classes.some((s) => s.weeks !== 'ONCE' && s.weekday === i + 1)));
  const all = courses.flatMap((c) => c.classes);
  // As many hours as the shown week needs, at least eight.
  const slots = byDay.flatMap((d) => d.slots);
  const from = slots.length ? Math.floor(Math.min(...slots.map((s) => minutesOf(s.startsAt))) / 60) : 8;
  const to = Math.max(from + 8, Math.ceil(Math.max(0, ...slots.map((s) => minutesOf(s.endsAt))) / 60));
  const following = slots.length ? null : nextClassDay(weekDays(day)[6], courses, settings);
  const week = weekNumber(day, settings.semesterStart);

  return (
    <Panel title="Timetable" icon={CalendarDays} className="timetable-panel" action={
      <span className="panel-tools">
        <span className="muted">{week > 0 && `Week ${week}, ${week % 2 ? 'odd' : 'even'}`}</span>
        <IconButton icon={ChevronLeft} label="Previous week" onClick={() => setDay(addDays(day, -7))} />
        <IconButton icon={ChevronRight} label="Next week" onClick={() => setDay(addDays(day, 7))} />
      </span>}>
      {!all.length ? <Empty action={<div className="button-row"><Button onClick={onImport}><FileUp />Import timetable</Button><Button onClick={onAdd}><Plus />Add subject</Button></div>}>Your week at university will appear here.</Empty> : !slots.length ? (
        <Empty action={following && <Button onClick={() => setDay(following)}>Next classes: {formatDay(following, { weekday: 'short', day: 'numeric', month: 'short' })}</Button>}>No classes this week.</Empty>
      ) : (
        <div className="table-wrap">
          <div className="timetable" style={{ '--hours': to - from, gridTemplateColumns: `3rem ${shown.map((d) => widthOf(d.slots)).join(' ')}` }}>
            <span />
            {shown.map((d) => <span key={d.day} className={d.day === today() ? 'tt-head today' : 'tt-head'}>{formatDay(d.day, { weekday: 'short', day: 'numeric' })}</span>)}
            <div className="tt-hours">{Array.from({ length: to - from }, (_, i) => <span key={i} style={{ '--at': i }}>{from + i}:00</span>)}</div>
            {shown.map((d) => (
              <div key={d.day} className="tt-day">
                {d.slots.map((s) => (
                  <button key={s.key} type="button" data-tone={toneIn(every, s.course)} className={`tt-slot ${s.kind === 'LECTURE' ? 'lecture' : ''}`} onClick={() => onPick(s.course)}
                    title={`${s.course.name}, ${s.startsAt.slice(0, 5)}–${s.endsAt.slice(0, 5)}${s.room ? `, ${s.room}` : ''}`}
                    style={{ '--at': minutesOf(s.startsAt) / 60 - from, '--long': (minutesOf(s.endsAt) - minutesOf(s.startsAt)) / 60, left: `${(s.column / s.columns) * 100}%`, width: `${100 / s.columns}%` }}>
                    <b>{s.course.name}</b>
                    <span>{s.startsAt.slice(0, 5)} {CLASS_KINDS.find((k) => k.id === s.kind)?.label}{s.room && `, ${s.room}`}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </Panel>
  );
}

/** A day with classes at the same time is wider, an empty one narrower. */
const widthOf = (slots) => {
  const columns = Math.max(0, ...slots.map((s) => s.columns));
  return `minmax(${[4.5, 6.5][columns] ?? 5.4 * columns}rem, ${columns || 0.6}fr)`;
};

function CourseRow({ course: c, onEdit }) {
  const save = useSave('courses');
  const remove = useRemove('courses');
  const exams = useList('exams');
  const tone = toneIn(useList('courses'), c);
  const mean = courseAverage(c);
  const over = c.absenceLimit !== null && c.absences > c.absenceLimit;
  const setAbsences = (n) => save.mutate({ ...c, absences: Math.max(0, n) });
  const erase = () => {
    const question = exams.some((e) => e.courseId === c.id) ? 'Delete the subject with its grades and exams?' : 'Delete the subject with its grades?';
    if (window.confirm(question)) remove.mutate({ item: c, undo: false });
  };
  return (
    <li className="course" data-tone={tone}>
      <div className="panel-head">
        <div><b><i className="swatch" />{c.name}</b><small className="muted">{[c.lecturer, c.ects && `${c.ects} ECTS`].filter(Boolean).join(', ')}</small></div>
        <RowActions name={c.name} onEdit={onEdit} onDelete={erase} />
      </div>
      <div className="course-facts">
        <span>Grades: {c.grades.length ? c.grades.map((g, i) => <span key={i} className="grade" title={`${g.title}, weight ${g.weight}`}>{fmtGrade(g.grade)}</span>) : '–'}{mean && <span className="muted"> average {fmt(mean, 2)}</span>}</span>
        {c.finalGrade ? <span>Final: <b>{fmtGrade(c.finalGrade)}</b></span> : (
          <span className="absences">Absences: <b className={over ? 'alarm' : undefined}>{c.absences}{c.absenceLimit !== null && ` / ${c.absenceLimit}`}</b>
            <IconButton icon={Minus} label={`Fewer absences: ${c.name}`} disabled={!c.absences || save.isPending} onClick={() => setAbsences(c.absences - 1)} />
            <IconButton icon={Plus} label={`More absences: ${c.name}`} disabled={save.isPending} onClick={() => setAbsences(c.absences + 1)} /></span>
        )}
      </div>
    </li>
  );
}

function ExamRow({ exam: e, onEdit }) {
  const remove = useRemove('exams');
  const course = useList('courses').find((c) => c.id === e.courseId);
  const days = daysBetween(today(), e.startsAt);
  const details = [EXAM_KINDS.find((k) => k.id === e.kind)?.label, course?.name !== e.title && course?.name, `${formatDay(e.startsAt, { weekday: 'short', day: 'numeric', month: 'short' })} ${timeOf(e.startsAt)}`.trim(), e.room];
  return (
    <li className="line exam">
      <span className="countdown">{days === 0 ? <small>today</small> : <><b>{days}</b><small>{dayWord(days)}</small></>}</span>
      <span><b>{e.title}</b><small>{details.filter(Boolean).join(', ')}</small>{e.notes && <small>{e.notes}</small>}</span>
      <RowActions name={e.title} onEdit={onEdit} onDelete={() => remove.mutate({ item: e })} />
    </li>
  );
}
