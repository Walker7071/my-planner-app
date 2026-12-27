import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { Bell, CircleAlert, CircleCheck, Contrast, Database, Download, Power, RefreshCw, RotateCcw, Save, Target, Zap } from 'lucide-react';
import { PhoneAccess, PhoneState } from '../components/PhonePanel';
import RestoreCopy from '../components/RestoreCopy';
import { Button, Field, FormActions, NumberField, PageHead, Panel, Select, Switch } from '../components/ui';
import { api, errorText, useAction, useSettings } from '../lib/api';
import { formatPast, today } from '../lib/dates';
import { num } from '../lib/format';
import { AWAY, sync as syncPhone } from '../lib/phone';
import { LEADS, REMINDERS } from '../lib/reminders';
import { setTheme, useTheme } from '../lib/theme';
import { toast } from '../lib/toast';
import { useFields } from '../lib/useFields';

export default function SettingsPage() {
  return (
    <div className="page">
      <PageHead title="Settings" />
      {AWAY
        ? <div className="thirds settings"><div className="stack"><PhoneState /></div><div className="stack"><Goals /></div><div className="stack"><Appearance /><Strava /></div></div>
        : <div className="thirds settings"><div className="stack"><Goals /><PhoneAccess /></div><div className="stack"><Reminders /><Strava /><Program /></div><div className="stack"><Appearance /><Backups /></div></div>}
    </div>
  );
}

const GOALS = ['weightGoal', 'height', 'weekKmGoal', 'weekGymGoal'];

/** Starts afresh when the goals were changed on the other device. */
function Goals() {
  const saved = useSettings();
  return <GoalsForm key={GOALS.map((key) => saved[key]).join('/')} saved={saved} />;
}

function GoalsForm({ saved }) {
  const save = useAction((values) => api('settings', { method: 'PUT', body: values }), ['settings']);
  const { values: v, field } = useFields(saved);
  const submit = (e) => {
    e.preventDefault();
    // Numbers are stored with a decimal point, whatever was typed. Settings from other pages are not sent.
    save.mutate(Object.fromEntries(GOALS.map((key) => [key, String(num(v[key]) ?? '')])), { onSuccess: () => toast('Saved') });
  };
  return (
    <Panel title="Goals" icon={Target} tone="pink">
      <form className="form" onSubmit={submit}>
        <NumberField label="Target weight (kg)" {...field('weightGoal')} />
        <NumberField label="Height (cm)" hint="Used for BMI" {...field('height')} />
        <NumberField label="Running per week (km)" {...field('weekKmGoal')} />
        <NumberField label="Gym workouts per week" {...field('weekGymGoal')} />
        <FormActions busy={save.isPending} label="Save goals" />
      </form>
    </Panel>
  );
}

const useProgram = () => useQuery({ queryKey: ['program'], queryFn: () => api('program') }).data;

const REMIND = [['remindClasses', 'Classes'], ['remindTraining', 'Training'], ['remindExams', 'Exams'], ['remindTasks', 'Tasks with an hour']];

function Reminders() {
  const program = useProgram();
  const saved = useSettings();
  const save = useAction((values) => api('settings', { method: 'PUT', body: values }), ['settings']);
  const test = useAction(() => api('reminders/test', { method: 'POST' }));
  return (
    <Panel title="Reminders" icon={Bell} tone="red">
      <div className="form">
        {REMIND.map(([key, label]) => <Select key={key} label={label} options={LEADS} value={saved[key] ?? REMINDERS[key]} onChange={(e) => save.mutate({ [key]: e.target.value })} />)}
      </div>
      <p className="muted small">Windows shows them while the program runs, also with its window closed. Classes in a row are announced once, and exams also the evening before.</p>
      {program?.notifications === false && <p className="sync-state"><CircleAlert aria-hidden="true" />They cannot be shown here: this works in the Windows program.</p>}
      {program?.notifications && <div className="button-row"><Button disabled={test.isPending} onClick={() => test.mutate(undefined, { onSuccess: () => toast('It appears in the corner of the screen. If not, look at “Do not disturb” in Windows.') })}><Bell />Show a test one</Button></div>}
    </Panel>
  );
}

function Strava() {
  const [params, setParams] = useSearchParams();
  const status = useQuery({ queryKey: ['integrations'], queryFn: () => api('integrations') }).data?.strava;
  const sync = useAction(async (days) => {
    await api(`integrations/strava/sync${days ? `?days=${days}` : ''}`, { method: 'POST' });
    if (AWAY) await syncPhone(); // the new activities come with everything else
  }, ['integrations', 'activities']);
  const connect = useAction((body) => api('integrations/strava', { method: 'PUT', body }), ['integrations']);
  const disconnect = useAction(() => api('integrations/strava', { method: 'DELETE' }), ['integrations']);
  const { values, field } = useFields({ clientId: '', clientSecret: '' });

  // Strava returns here after its consent screen.
  const result = params.get('strava');
  const { mutate: startSync } = sync;
  useEffect(() => {
    if (!result) return;
    setParams({}, { replace: true });
    if (result === 'connected') {
      toast('Strava connected. Importing activities.');
      startSync(null);
    } else {
      toast(result === 'denied' ? 'Strava was not given permission.' : errorText(result), { error: true });
    }
  }, [result, setParams, startSync]);

  if (AWAY && !status?.connected) return null; // the account is connected on the computer
  if (!status) return <Panel title="Strava" icon={Zap} tone="orange" />;
  if (status.connected) {
    const { lastSync, error, report } = status;
    return (
      <Panel title="Strava" icon={Zap} tone="orange">
        <p className="sync-state">{error ? <CircleAlert aria-hidden="true" /> : <CircleCheck aria-hidden="true" />}
          {error ? errorText(error) : lastSync ? `Synced: ${new Date(lastSync).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}` : 'Connected. Nothing has been imported yet.'}</p>
        {report && <p className="muted">Activities checked: {report.activities}</p>}
        <div className="button-row">
          <Button primary disabled={sync.isPending} onClick={() => sync.mutate(null)}><RefreshCw className={sync.isPending ? 'spin' : ''} />{sync.isPending ? 'Importing…' : 'Sync now'}</Button>
          {!AWAY && <Button disabled={sync.isPending} onClick={() => sync.mutate(365)}>Import a full year</Button>}
          {!AWAY && <Button quiet onClick={() => window.confirm('Disconnect the account? Imported activities stay in the planner.') && disconnect.mutate()}>Disconnect</Button>}
        </div>
        <p className="muted small">While the program is running, new activities arrive by themselves every hour.</p>
      </Panel>
    );
  }
  const submit = (e) => {
    e.preventDefault();
    connect.mutate(values, { onSuccess: () => { window.location.href = '/api/integrations/strava/authorize'; } });
  };
  return (
    <Panel title="Strava" icon={Zap} tone="orange">
      <form className="form" onSubmit={submit}>
        <ol className="wide steps">
          <li>Create an app on this page (Strava requires a paid subscription for it): <a href="https://www.strava.com/settings/api" target="_blank" rel="noreferrer">strava.com/settings/api</a></li>
          <li>In “Authorization Callback Domain” enter localhost.</li>
          <li>Copy the Client ID and Client Secret here.</li>
        </ol>
        <Field label="Client ID" autoComplete="off" required={!status.configured} {...field('clientId')} />
        <Field label="Client Secret" type="password" autoComplete="off" required={!status.configured} {...field('clientSecret')} />
        <div className="form-actions">
          {status.configured && <a className="btn" href="/api/integrations/strava/authorize">Sign in with the saved key</a>}
          <Button primary type="submit" disabled={connect.isPending || !values.clientId}>Connect Strava</Button>
        </div>
      </form>
    </Panel>
  );
}

const THEMES = [{ id: 'dark', label: 'Black' }, { id: 'light', label: 'White' }];

function Appearance() {
  const theme = useTheme();
  return (
    <Panel title="Theme" icon={Contrast} tone="indigo">
      <div className="themes" role="group" aria-label="Theme">
        {THEMES.map(({ id, label }) => (
          <button key={id} type="button" data-look={id} aria-pressed={theme === id} onClick={() => setTheme(id)}>
            <span className="look" aria-hidden="true"><i data-tone="blue" /><i data-tone="orange" /><i data-tone="green" /><i data-tone="pink" /></span>{label}
          </button>
        ))}
      </div>
      {!AWAY && <p className="muted small">Everything grows and shrinks with the window. F11 turns full screen on and off.</p>}
    </Panel>
  );
}

const FAILED = { backup: 'The last backup did not work. Is the disk full?', folder: 'The second folder cannot be reached, so only the first copy was made.' };

function Backups() {
  const client = useQueryClient();
  const { data: status } = useQuery({ queryKey: ['backups'], queryFn: () => api('backups') });
  if (!status) return <Panel title="Backups" icon={Save} tone="green" />;
  return <BackupPanel key={status.secondFolder ?? ''} status={status} onStatus={(next) => client.setQueryData(['backups'], next)} />;
}

const RESTORING = {
  waiting: { title: 'Restoring…', text: 'The program starts again with the data of the copy. It takes a few seconds.' },
  back: { title: 'The copy could not be opened', text: 'Nothing has changed: your data is as it was before.' },
  lost: { title: 'The program did not come back', text: 'Start My Planner again. Your data is safe.' },
};

function BackupPanel({ status, onStatus }) {
  const { newest, count, error, folder } = status;
  const now = useAction(() => api('backups', { method: 'POST' }));
  const choose = useAction((path) => api('backups', { method: 'PUT', body: { folder: path } }));
  const [second, setSecond] = useState(status.secondFolder ?? '');
  const [choosing, setChoosing] = useState(false);
  const [restoring, setRestoring] = useState(null); // a key of RESTORING
  const done = (message) => ({ onSuccess: (next) => { onStatus(next); toast(next.error ? FAILED[next.error] : message, { error: Boolean(next.error) }); } });
  const submit = (e) => {
    e.preventDefault();
    choose.mutate(second.trim(), done(second.trim() ? 'Backups go to this folder as well' : 'Only one copy from now on'));
  };
  if (restoring) {
    return (
      <div className="boot over" role="status">
        <h1>{RESTORING[restoring].title}</h1>
        <p>{RESTORING[restoring].text}</p>
        {restoring === 'back' && <Button primary onClick={() => window.location.assign('/')}>Go on</Button>}
      </div>
    );
  }
  return (
    <Panel title="Backups" icon={Save} tone="green">
      <p className="sync-state">{error ? <CircleAlert aria-hidden="true" /> : <CircleCheck aria-hidden="true" />}
        {error ? FAILED[error] : newest ? `Newest: ${newest === today() ? 'today' : formatPast(newest)}, ${count} in all` : 'The first one is made a few seconds after the start.'}</p>
      <p className="muted small">One copy a day is made by itself while the program runs. The last two weeks stay, and one copy a month for a year. They are in {folder}.</p>
      <form className="backup-folder" onSubmit={submit}>
        <Field label="Second folder, for example on another disk" placeholder="D:\Backups" maxLength={255} autoComplete="off" value={second} onChange={(e) => setSecond(e.target.value)} />
        <Button type="submit" disabled={choose.isPending || second.trim() === (status.secondFolder ?? '')}>Save</Button>
      </form>
      <div className="button-row">
        <Button disabled={now.isPending} onClick={() => now.mutate(undefined, done('Backup made'))}><Save />Back up now</Button>
        <a className="btn" href="/api/backup" download><Download aria-hidden="true" />Download</a>
        <Button onClick={() => setChoosing(true)}><RotateCcw />Restore…</Button>
      </div>
      {choosing && <RestoreCopy onClose={() => setChoosing(false)} onBusy={setRestoring} />}
    </Panel>
  );
}

function Program() {
  const [off, setOff] = useState(false);
  const autostart = useProgram()?.autostart ?? null;
  const change = useAction((on) => api('program', { method: 'PUT', body: { autostart: on } }), ['program']);
  const shutdown = useAction(() => api('shutdown', { method: 'POST' }));
  if (off) {
    return <div className="boot over"><h1>The program is off</h1><p>You can close this window.</p></div>;
  }
  return (
    <Panel title="Program" icon={Database} tone="mint">
      {autostart !== null && (
        <Switch label="Start with Windows" hint="Without a window: reminders and backups work, and the planner opens at once." checked={change.isPending ? change.variables : autostart} disabled={change.isPending} onChange={(e) => change.mutate(e.target.checked)} />
      )}
      <p className="muted">Everything is stored only on this computer, in the .my-planner folder of your user directory.</p>
      <div className="button-row">
        <Button onClick={() => shutdown.mutate(undefined, { onSuccess: () => { setOff(true); window.close(); } })}><Power />Turn the program off</Button>
      </div>
    </Panel>
  );
}
