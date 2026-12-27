import { useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CircleAlert, CircleCheck, RefreshCw, Smartphone } from 'lucide-react';
import { encode } from 'uqr';
import { api, useAction } from '../lib/api';
import { waitingText } from '../lib/format';
import { isInstalled, useInstall } from '../lib/install';
import { sync, useConnection } from '../lib/phone';
import { Button, Panel, Switch } from './ui';

const page = (href, text) => <a href={href} target="_blank" rel="noreferrer">{text}</a>;
/** What to do when Tailscale is not ready, by the code of the server. */
const PROBLEMS = {
  missing: <>Install {page('https://tailscale.com/download', 'Tailscale')} on this computer and on the phone, and sign in to the same account on both. It is a private network between your own devices, free for personal use.</>,
  signedOut: <>Tailscale is installed, but turned off or not signed in. Open it from the icon beside the clock.</>,
  noHttps: <>Two settings of Tailscale are missing. First give this computer a neutral name in {page('https://login.tailscale.com/admin/machines', 'Machines')}, because it gets into a public list of certificates. Then press “Enable HTTPS” in {page('https://login.tailscale.com/admin/dns', 'DNS')}.</>,
  taken: <>Tailscale already leads the address of this computer to another program, so the planner leaves it alone.</>,
  failed: <>Tailscale does not answer. Try again in a moment.</>,
};

const agoText = (time) => {
  const minutes = Math.round((Date.now() - new Date(time)) / 60_000);
  return minutes < 2 ? 'just now' : minutes < 60 ? `${minutes} min ago` : new Date(time).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
};

/** On the computer: lets the phone in and shows where it has to go. */
export function PhoneAccess() {
  const client = useQueryClient();
  const { data: status } = useQuery({ queryKey: ['phone'], queryFn: () => api('phone'), refetchInterval: (query) => (query.state.data?.on ? (query.state.data.ready ? 15_000 : 2_000) : false) });
  const change = useAction((on) => api('phone', { method: 'PUT', body: { on } }));
  const turn = (on) => change.mutate(on, { onSuccess: (next) => client.setQueryData(['phone'], next) });
  if (!status) return <Panel title="Phone" icon={Smartphone} tone="blue" />;
  const { on, ready, address, lastSeen, problem } = status;
  return (
    <Panel title="Phone" icon={Smartphone} tone="blue" className="phone-panel">
      <Switch label="Open the planner on my phone" hint="Only devices signed in to your own Tailscale account get in, and only to your plans, not to backups or keys." checked={change.isPending ? change.variables : on} disabled={change.isPending} onChange={(e) => turn(e.target.checked)} />
      {problem && <p className="sync-state"><CircleAlert aria-hidden="true" /><span>{PROBLEMS[problem] ?? PROBLEMS.failed}</span></p>}
      {problem && !on && <div className="button-row"><Button disabled={change.isPending} onClick={() => turn(true)}><RefreshCw />Try again</Button></div>}
      {on && !ready && <p className="sync-state" role="status"><RefreshCw className="spin" aria-hidden="true" />Preparing a safe address. The first time it takes up to a minute.</p>}
      {on && ready && !problem && (
        <div className="phone-steps">
          <QrCode text={address} />
          <ol className="steps">
            <li>Switch on Tailscale on the phone.</li>
            <li>Scan the code and open the page in Chrome or Safari.</li>
            <li>Press Install, or “Add to Home screen” in the menu of the browser.</li>
          </ol>
        </div>
      )}
      {on && ready && !problem && <p className="muted small">{lastSeen ? `The phone was here ${agoText(lastSeen)}. ` : ''}It keeps a copy and works without a connection too. What you change there arrives as soon as this program runs.</p>}
    </Panel>
  );
}

/** Dark on white in both themes, because some cameras cannot read it the other way round. */
function QrCode({ text }) {
  const { size, path } = useMemo(() => {
    const { data, size: side } = encode(text, { ecc: 'M', border: 2 });
    return { size: side, path: data.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : ''))).join('') };
  }, [text]);
  return <svg className="qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`QR code of ${text}`} shapeRendering="crispEdges"><rect width={size} height={size} fill="#fff" /><path d={path} fill="#000" /></svg>;
}

/** On the phone: how fresh its copy is. */
export function PhoneState() {
  const { online, refused, syncedAt, waiting } = useConnection();
  const install = useInstall();
  const Icon = online === false ? CircleAlert : CircleCheck;
  const text = refused ? 'The computer does not let this phone in.' : online === false ? 'The computer cannot be reached. Everything works, and changes are sent later.' : online ? 'Connected with the computer' : 'Connecting…';
  return (
    <Panel title="This phone" icon={Smartphone} tone="blue">
      <p className="sync-state"><Icon aria-hidden="true" />{text}</p>
      <p className="muted small">{syncedAt ? `Last synced ${agoText(syncedAt)}.` : 'Nothing has been synced yet.'}{waiting > 0 && ` ${waitingText(waiting)} to be sent.`} Backups, reminders and the Strava account are set on the computer.</p>
      <div className="button-row">
        <Button onClick={sync}><RefreshCw />Sync now</Button>
        {install && <Button primary onClick={install}><Smartphone />Install</Button>}
      </div>
      {!install && !isInstalled() && <p className="muted small">To have it like an app, choose “Add to Home screen” in the menu of the browser.</p>}
    </Panel>
  );
}
