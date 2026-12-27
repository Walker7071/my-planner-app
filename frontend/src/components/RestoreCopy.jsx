import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileArchive, History, RotateCcw } from 'lucide-react';
import { api, errorText } from '../lib/api';
import { formatDay, today } from '../lib/dates';
import { toast } from '../lib/toast';
import { Button, Empty, Modal, Tile } from './ui';

const DATE = { weekday: 'short', day: 'numeric', month: 'long' };
const whenMade = (madeAt) => {
  const day = madeAt.slice(0, 10);
  return `${day === today() ? 'Today' : formatDay(day, { ...DATE, ...(day.slice(0, 4) !== today().slice(0, 4) && { year: 'numeric' }) })}, ${madeAt.slice(11, 16)}`;
};
const nameOf = (chosen) => (chosen instanceof File ? `the file ${chosen.name}` : `the copy from ${whenMade(chosen.madeAt)}`);
const pause = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** Waits until the server has started again. 'lost' when it does not come back within a minute and a half, 'back' with the old data. */
async function startedAgain(before) {
  for (let i = 0; i < 180; i++) {
    await pause(500);
    const { run, wentBack } = await api('run').catch(() => ({ run: before }));
    if (run !== before) return wentBack ? 'back' : 'restored';
  }
  return 'lost';
}

/** Chooses a backup and puts it in the place of the present data. `onBusy` tells that the program is starting again. */
export default function RestoreCopy({ onClose, onBusy }) {
  const { data: copies } = useQuery({ queryKey: ['copies'], queryFn: () => api('backups/copies'), staleTime: 0 });
  const [chosen, setChosen] = useState(null); // one of the copies or a File
  const [waiting, setWaiting] = useState(false);

  const restore = async () => {
    setWaiting(true);
    try {
      const { run } = await api('run');
      const { restarting } = await api('backups/restore', { method: 'POST', body: chosen instanceof File ? new Blob([chosen]) : { file: chosen.file } });
      if (!restarting) {
        toast('The copy is ready. Start the program again to see it.');
        onClose();
        return;
      }
      onBusy('waiting');
      const end = await startedAgain(run);
      if (end === 'restored') window.location.assign('/');
      else onBusy(end);
    } catch (e) {
      toast(errorText(e.message), { error: true });
      setWaiting(false);
      setChosen(null);
    }
  };

  if (chosen) {
    return (
      <Modal title="Restore this copy?" onClose={() => !waiting && onClose()}>
        <p>Everything in the planner is replaced by {nameOf(chosen)}.</p>
        <p className="muted restore-note">What you have now is saved first and joins the list, so you can come back to it. The Strava connection stays.</p>
        <div className="form-actions">
          <Button quiet disabled={waiting} onClick={() => setChosen(null)}>Back</Button>
          <Button primary disabled={waiting} onClick={restore}><RotateCcw />{waiting ? 'Restoring…' : 'Restore'}</Button>
        </div>
      </Modal>
    );
  }
  return (
    <Modal title="Restore a backup" onClose={onClose}>
      {copies?.length === 0 && <Empty>There are no copies on this computer yet.</Empty>}
      <ul className="rows copies">
        {copies?.map((c) => (
          <li key={c.file} className="line">
            <Tile icon={c.beforeRestore ? History : FileArchive} tone={c.beforeRestore ? 'orange' : 'green'} />
            <span><b>{whenMade(c.madeAt)}</b><small>{c.beforeRestore ? 'Saved before a restore' : 'Daily copy'}</small></span>
            <Button aria-label={`Restore the copy from ${whenMade(c.madeAt)}`} onClick={() => setChosen(c)}>Restore</Button>
          </li>
        ))}
      </ul>
      <label className="btn file-btn"><FileArchive aria-hidden="true" />Choose a file…
        <input type="file" className="sr-only" accept=".zip,application/zip" onChange={(e) => setChosen(e.target.files[0] ?? null)} />
      </label>
    </Modal>
  );
}
