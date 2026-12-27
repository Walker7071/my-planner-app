import { useEffect, useState } from 'react';
import { Hourglass, X } from 'lucide-react';
import { chime } from '../lib/chime';
import { clock } from '../lib/format';
import { extendRest, stopRest, useRest } from '../lib/rest';
import { toast } from '../lib/toast';
import { Button, IconButton } from './ui';

/** The pause between two sets, in sight on every page until it is over. */
export default function RestTimer() {
  const rest = useRest();
  return rest && <Countdown key={rest.endsAt} {...rest} />;
}

function Countdown({ endsAt, seconds }) {
  const [left, setLeft] = useState(() => Math.ceil((endsAt - Date.now()) / 1000));
  useEffect(() => {
    // Counts towards a fixed moment, so a throttled background tab does not make it late.
    const tick = setInterval(() => {
      const now = Math.ceil((endsAt - Date.now()) / 1000);
      setLeft(now);
      if (now > 0) return;
      stopRest();
      chime();
      navigator.vibrate?.([250, 120, 250]);
      toast('Rest is over. Next set.');
    }, 250);
    return () => clearInterval(tick);
  }, [endsAt]);
  return (
    <div className="rest-timer" data-tone="orange" role="timer" aria-label="Rest between sets" style={{ '--left': Math.max(0, left / seconds) }}>
      <Hourglass aria-hidden="true" /><span>Rest</span><b>{clock(left)}</b>
      <Button onClick={() => extendRest(30)}>+30 s</Button>
      <IconButton icon={X} label="Skip the rest" onClick={stopRest} />
    </div>
  );
}
