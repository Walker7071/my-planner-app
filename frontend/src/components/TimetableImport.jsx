import { useState } from 'react';
import { FileUp } from 'lucide-react';
import { api, useAction, useList, useSettings } from '../lib/api';
import { formatDay } from '../lib/dates';
import { CLASS_KINDS } from '../lib/study';
import { courseFrom, decode, matching, readTimetable } from '../lib/timetableCsv';
import { toast } from '../lib/toast';
import { FormActions } from './ui';

const LONG = { day: 'numeric', month: 'short', year: 'numeric' };

/** Choosing the file, then a look at what is in it, then saving. */
export default function TimetableImport({ onDone }) {
  const courses = useList('courses');
  const settings = useSettings();
  const [plan, setPlan] = useState(null);
  const [over, setOver] = useState(false);
  const save = useAction(async ({ subjects, semester }) => {
    for (const subject of subjects) {
      const course = courseFrom(subject, courses);
      await api(course.id ? `courses/${course.id}` : 'courses', { method: course.id ? 'PUT' : 'POST', body: course });
    }
    if (semester) await api('settings', { method: 'PUT', body: semester });
  }, ['courses', 'settings']);

  const read = async (file) => {
    if (!file) return;
    const found = readTimetable(decode(await file.arrayBuffer()));
    if (found?.subjects.length) setPlan(found);
    else toast(found ? 'There are no classes in this file.' : 'This is not a timetable file. It needs the columns nazwa_przedmiotu, data, poczatek and koniec.', { error: true });
  };

  if (!plan) {
    return (
      <label className={over ? 'drop over' : 'drop'} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); read(e.dataTransfer.files[0]); }}>
        <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => { read(e.target.files[0]); e.target.value = ''; }} />
        <FileUp aria-hidden="true" />
        <b>Choose the CSV file from your university</b>
        <span className="muted">or drop it here. You will see what is in it before anything is saved.</span>
      </label>
    );
  }

  const { subjects, skipped } = plan;
  const dates = subjects.flatMap((s) => s.classes.map((c) => c.date)).sort();
  const [first, last] = [dates[0], dates.at(-1)];
  const semester = !settings.semesterStart && !settings.semesterEnd ? { semesterStart: first, semesterEnd: last } : null;
  const known = subjects.filter((s) => matching(s, courses));
  const submit = (e) => {
    e.preventDefault();
    save.mutate({ subjects, semester }, { onSuccess: () => { toast(`Imported classes: ${dates.length}`); onDone(); } });
  };
  return (
    <form onSubmit={submit}>
      <p><b>{dates.length} classes</b> in {subjects.length} subjects, {formatDay(first, LONG)} – {formatDay(last, LONG)}.</p>
      <ul className="rows import-list">
        {subjects.map((s) => (
          <li key={s.name} className="line">
            <span><b>{s.name}</b><small>{[s.lecturer, kindsOf(s.classes)].filter(Boolean).join(' · ')}</small></span>
            {known.includes(s) && <span className="tag line-end" data-tone="yellow">Update</span>}
          </li>
        ))}
      </ul>
      {known.length > 0 && <p className="muted small">Subjects marked “Update” are already here. Their classes will be replaced with the ones from the file; grades, absences and exams stay.</p>}
      {semester && <p className="muted small">The semester will be set to these dates. You can change it under Semester.</p>}
      {skipped > 0 && <p className="muted small">Rows left out because the name, date or hours could not be read: {skipped}.</p>}
      <FormActions onCancel={onDone} busy={save.isPending} label={save.isPending ? 'Importing…' : 'Import'} />
    </form>
  );
}

/** "15 × Lecture, 7 × Project" */
const kindsOf = (classes) => CLASS_KINDS.map((k) => [classes.filter((c) => c.kind === k.id).length, k.label]).filter(([n]) => n).map(([n, label]) => `${n} × ${label}`).join(', ');
