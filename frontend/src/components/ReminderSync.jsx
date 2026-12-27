import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { nowLocal, today } from '../lib/dates';
import { AWAY, useConnection } from '../lib/phone';
import { remindersAhead } from '../lib/reminders';
import { useDayLists } from '../lib/useTraining';

/**
 * Tells the server what to remind of in the next weeks, again after every change. The server shows the notifications, because it
 * runs also when no window is open. Nothing is drawn here.
 */
export default function ReminderSync() {
  const lists = useDayLists();
  const { online, waiting } = useConnection();
  const ready = !AWAY || (online && !waiting);
  const [day, setDay] = useState(today);
  useEffect(() => {
    const timer = setInterval(() => setDay(today()), 600_000);
    return () => clearInterval(timer);
  }, []);
  const text = useMemo(() => JSON.stringify(remindersAhead(lists, nowLocal(), day)), [lists, day]);
  useEffect(() => {
    // A failure is no news for the user: the next change or the next start sends the list again.
    if (ready) api('reminders', { method: 'PUT', body: JSON.parse(text) }).catch(() => {});
  }, [text, ready]);
  return null;
}
