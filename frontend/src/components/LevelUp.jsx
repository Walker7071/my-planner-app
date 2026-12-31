import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, useAction, useSettings } from '../lib/api';
import { news, rankOf, seenOf } from '../lib/level';
import { useProgress } from '../lib/useProgress';
import { BadgeMedal, RankMedal } from './Medal';
import { Button, Modal } from './ui';

const TONES = ['yellow', 'pink', 'cyan', 'green', 'orange', 'purple'];
const MOST = 4; // badges shown by name
const PAUSE = 900; // ms; what was just saved closes its window first

/** Celebrates a new level and new badges, once for the phone and the computer together. */
export default function LevelUp() {
  const progress = useProgress();
  const settings = useSettings();
  const { mutate } = useAction((values) => api('settings', { method: 'PUT', body: values }), ['settings']);
  const [shown, setShown] = useState(null);
  const [past, setPast] = useState(null); // celebrated here, until the settings know about it
  const found = news(progress, settings);
  const key = found && [found.level, ...found.badges.map((b) => b.id)].join();
  const silent = !settings['level.seen'] || (found && settings['level.quiet']);

  useEffect(() => {
    if (silent) mutate(seenOf(progress, settings));
  }, [silent, key]); // eslint-disable-line react-hooks/exhaustive-deps -- the rest is what is written down at that moment

  useEffect(() => {
    if (!key || silent || shown || key === past) return undefined;
    // Never over another window, and never where nobody looks.
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible' && !document.querySelector('dialog[open]')) setShown({ ...found, before: Number(settings['level.seen']) });
    }, PAUSE);
    return () => clearInterval(timer);
  }, [key, silent, shown, past]); // eslint-disable-line react-hooks/exhaustive-deps -- `key` stands for `found`

  if (!shown) return null;
  const close = () => {
    setPast(key);
    setShown(null);
    mutate(seenOf(progress, settings));
  };
  const { level, badges, before } = shown;
  const rank = rankOf(level ?? before);
  const promoted = level && rank !== rankOf(before);
  const title = level ? `Level ${level}` : badges.length > 1 ? `${badges.length} new badges` : 'A new badge';
  return (
    <Modal title={title} bare onClose={close}>
      <div className="level-up" data-tone={level ? rank.tone : 'yellow'}>
        <span className="confetti" aria-hidden="true">{Array.from({ length: 36 }, (_, i) => <i key={i} data-tone={TONES[i % TONES.length]} style={{ '--a': `${i * 137.5}deg`, '--far': `${9 + ((i * 7) % 11)}rem`, '--late': `${(i % 6) * 0.03}s` }} />)}</span>
        {level && <RankMedal rank={rank} className="big" />}
        <h2>{title}</h2>
        {level && <p>{promoted ? <>New rank: <b>{rank.name}</b></> : rank.name}</p>}
        {badges.length > 0 && (
          <ul>{badges.slice(0, MOST).map((b) => <li key={b.id}><BadgeMedal badge={b} /><span><b>{b.name}</b><small>{b.text}</small></span></li>)}</ul>
        )}
        {badges.length > MOST && <p>and {badges.length - MOST} more</p>}
        <div className="button-row"><Button primary onClick={close}>Nice</Button><Link className="btn" to="/level" onClick={close}>See them all</Link></div>
      </div>
    </Modal>
  );
}
