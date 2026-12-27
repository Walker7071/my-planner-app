import { useState } from 'react';
import { CloudOff, ShieldAlert, Smartphone, X } from 'lucide-react';
import { useInstall } from '../lib/install';
import { useConnection } from '../lib/phone';
import { waitingText } from '../lib/format';
import { Button, IconButton } from './ui';

/** One line on top of the pages on the phone, only when there is something to know. */
export default function PhoneBar() {
  const { online, refused, waiting } = useConnection();
  const install = useInstall();
  const [later, setLater] = useState(() => localStorage.getItem('installLater') === 'yes');
  if (refused) return <p className="phone-bar" role="status" data-tone="red"><ShieldAlert aria-hidden="true" /><span>The computer does not let this phone in. Look there in Settings, Phone.</span></p>;
  if (online === false) {
    return <p className="phone-bar" role="status" data-tone="yellow"><CloudOff aria-hidden="true" /><span><b>Offline.</b> {waiting ? `${waitingText(waiting)} for the computer.` : 'You can use everything as usual.'}</span></p>;
  }
  if (install && !later) {
    return (
      <p className="phone-bar" data-tone="blue"><Smartphone aria-hidden="true" /><span>Put the planner on your home screen.</span>
        <Button primary onClick={install}>Install</Button>
        <IconButton icon={X} label="Not now" onClick={() => { localStorage.setItem('installLater', 'yes'); setLater(true); }} />
      </p>
    );
  }
  return null;
}
