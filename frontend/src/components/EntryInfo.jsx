import { Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDay } from '../lib/dates';
import { groupSets, setText, volume } from '../lib/fitness';
import { fmt } from '../lib/format';
import { CLASS_KINDS } from '../lib/study';
import { Button } from './ui';

/** A class or a saved workout, opened from the calendar. They are edited on their own pages. */
export default function EntryInfo({ entry, onDelete, deleteLabel }) {
  const { kind, item, day } = entry;
  const study = kind === 'class';
  const facts = study
    ? [CLASS_KINDS.find((k) => k.id === item.kind)?.label, item.room, item.course.lecturer]
    : [item.durationMin && `${item.durationMin} min`, `${fmt(volume(item.sets))} kg`];
  return (
    <>
      <p><b>{formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}{study && `, ${item.startsAt.slice(0, 5)}–${item.endsAt.slice(0, 5)}`}</b></p>
      <p className="muted">{facts.filter(Boolean).join(', ')}</p>
      {!study && <ul className="set-list">{groupSets(item.sets).map((g, i) => <li key={i}><span>{g.exercise}</span><span className="muted">{g.sets.map(setText).join('  ')}</span></li>)}</ul>}
      <div className="form-actions entry-actions">
        <Button quiet className="apart" onClick={onDelete}><Trash2 />{deleteLabel}</Button>
        <Link className="btn" to={study ? '/study' : `/training?view=log&edit=${item.id}`}>{study ? 'Open Studies' : 'Edit workout'}</Link>
      </div>
    </>
  );
}
