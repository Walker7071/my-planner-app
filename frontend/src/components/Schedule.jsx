import { useMemo, useState } from 'react';
import { discardLabel, hourOf, scheduleOf } from '../lib/schedule';
import { useClashes } from '../lib/useClashes';
import { useDiscard } from '../lib/useDiscard';
import { useReschedule } from '../lib/useReschedule';
import { useDayLists, useWeekPlan } from '../lib/useTraining';
import Clashes from './Clashes';
import EntryInfo from './EntryInfo';
import { ActivityForm, TaskForm } from './forms';
import HourGrid from './HourGrid';
import { ExamForm } from './studyForms';
import TimeOffForm from './TimeOffForm';
import { SessionForm, SessionOnceForm } from './trainingForms';
import { Modal } from './ui';

/** Everything on the given days of one week, hour by hour. A press on an entry opens it, on an empty hour it adds a task. */
export default function Schedule({ days, selected, onPick }) {
  const lists = useDayLists();
  const clashes = useClashes(days);
  const training = useWeekPlan(days[0]);
  const reschedule = useReschedule();
  const discard = useDiscard();
  const [open, setOpen] = useState(null); // { entry } or { day, minute } or { every: session }
  const close = () => setOpen(null);
  const entries = useMemo(
    () => days.flatMap((d) => scheduleOf(d, { ...lists, training })).map((e) => (clashes.some((c) => c.entry.key === e.key) ? { ...e, clash: true } : e)),
    [days, lists, training, clashes],
  );
  const { entry } = open ?? {};
  const removal = entry && { deleteLabel: discardLabel(entry), onDelete: () => { discard(entry); close(); } };

  return (
    <>
      <Clashes clashes={clashes} limit={days.length > 1 ? 2 : 1} />
      <HourGrid days={days} entries={entries} selected={selected} onPick={onPick} onOpen={(e) => setOpen({ entry: e })} onAdd={(day, minute) => setOpen({ day, minute })} onMove={reschedule} onRemove={discard} />
      {open && (
        <Modal title={open.every ? 'Every week' : entry ? entry.title : 'New task'} onClose={close}>
          {open.every ? <SessionForm session={open.every} onDone={close} />
            : !entry ? <TaskForm date={open.day} time={hourOf(open.minute)} onDone={close} />
              : entry.kind === 'task' ? <TaskForm task={entry.item} onDone={close} removal={removal} />
                : entry.kind === 'exam' ? <ExamForm exam={entry.item} onDone={close} removal={removal} />
                  : entry.kind === 'off' ? <TimeOffForm off={entry.item} onDone={close} />
                    : entry.kind === 'activity' ? <ActivityForm activity={entry.item} onDone={close} removal={removal} />
                    : entry.kind === 'session' ? <SessionOnceForm entry={entry} onEvery={(every) => setOpen({ every })} onDone={close} removal={removal} />
                      : <EntryInfo entry={entry} {...removal} />}
        </Modal>
      )}
    </>
  );
}
