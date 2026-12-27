import { CalendarCheck } from 'lucide-react';
import { formatDay, today } from '../lib/dates';
import { nextSession, whenOf } from '../lib/training';
import { useTrainingLists } from '../lib/useTraining';
import { Stat } from './ui';

/** When the next planned session of a type is; nothing without a plan. */
export default function NextSession({ type, label }) {
  const next = nextSession(type, useTrainingLists());
  if (!next) return null;
  return <Stat icon={CalendarCheck} label={label} value={next.day === today() ? 'Today' : formatDay(next.day, { weekday: 'short' })} unit={next.day === today() ? '' : formatDay(next.day)} note={[next.title, whenOf(next)].filter(Boolean).join(', ')} />;
}
