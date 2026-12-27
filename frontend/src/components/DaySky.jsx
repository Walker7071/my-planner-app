import { ChevronLeft, ChevronRight } from 'lucide-react';
import { agenda, hourOf, spell } from '../lib/schedule';
import { useList, useSettings } from '../lib/api';
import { addDays, daysBetween, formatDay, today } from '../lib/dates';
import { MODULES } from '../lib/modules';
import { dayWord } from '../lib/study';
import { useNow } from '../lib/useNow';
import { useWeekPlan } from '../lib/useTraining';
import { Button, IconButton } from './ui';

const DAY = 24 * 60;
// Colours of the sky by hour: [hour, high, low]. All are dark enough for white text.
const SKY = [
  [0, '#070b24', '#1b1f5e'], [5, '#10123c', '#4a3585'], [6.5, '#2c3a8c', '#b8507a'], [8, '#1d5fb8', '#a8663c'], [10, '#0c58ba', '#2b84d6'],
  [15, '#0c58ba', '#2b84d6'], [17, '#23479e', '#b8602f'], [18.5, '#2a2772', '#a83c68'], [20.5, '#10164a', '#43308a'], [24, '#070b24', '#1b1f5e'],
];

function skyAt(minute) {
  const hour = minute / 60;
  const i = Math.max(1, SKY.findIndex(([h]) => h >= hour));
  const [a, b] = [SKY[i - 1], SKY[i]];
  const share = ((hour - a[0]) / (b[0] - a[0])) * 100;
  const mix = (n) => `color-mix(in oklab, ${b[n]} ${share}%, ${a[n]})`;
  return { '--high': mix(1), '--low': mix(2) };
}

/** The chosen day under the sky of the current hour: the clock, what comes next and all 24 hours on one line. */
export default function DaySky({ day, onPick }) {
  const now = useNow();
  const lists = { courses: useList('courses'), exams: useList('exams'), tasks: useList('tasks'), activities: useList('activities'), training: useWeekPlan(day) };
  const entries = agenda(day, { ...lists, settings: useSettings() });
  const away = daysBetween(today(), day);
  const minute = away < 0 ? DAY : away > 0 ? 0 : now.getHours() * 60 + now.getMinutes();
  const light = away ? 12 * 60 : minute;
  const night = light < 6 * 60 || light >= 19 * 60;
  const next = entries.filter((e) => e.to > minute).slice(0, 3);
  const when = (e) => (away ? null : e.from <= minute ? `now, ${spell(e.to - minute)} left` : `in ${spell(e.from - minute)}`);
  const at = (m) => `${(m / DAY) * 100}%`;

  return (
    <header className={night ? 'sky night' : 'sky'} style={skyAt(light)}>
      <div className="sky-now">
        <h1>{formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}</h1>
        <p><b>{away ? `${away > 0 ? '+' : '−'}${Math.abs(away)}` : hourOf(minute)}</b>
          <span>{away ? `${dayWord(Math.abs(away))} ${away > 0 ? 'from now' : 'ago'}` : `${spell(DAY - minute)} left today`}</span></p>
      </div>
      <ol className="next">
        {!next.length && <li>{entries.length ? 'Nothing more with a set hour.' : 'Nothing with a set hour on this day.'}</li>}
        {next.map((e) => {
          const Icon = MODULES[e.module].icon;
          return (
            <li key={e.key}><span className="tile" data-tone={MODULES[e.module].tone}><Icon aria-hidden="true" /></span>
              <time>{hourOf(e.from)}</time>
              <span className="next-text"><span><b>{e.title}</b>{when(e) && <small className="when">{when(e)}</small>}</span>{e.detail && <small>{e.detail}</small>}</span></li>
          );
        })}
      </ol>
      <div className="sky-tools">
        {away !== 0 && <Button onClick={() => onPick(today())}>Back to today</Button>}
        <IconButton icon={ChevronLeft} label="Previous day" onClick={() => onPick(addDays(day, -1))} />
        <IconButton icon={ChevronRight} label="Next day" onClick={() => onPick(addDays(day, 1))} />
      </div>
      <div className="hours" role="img" aria-label={`The day by hour, ${Math.round((minute / DAY) * 100)}% has passed`}>
        <span className="passed" style={{ width: at(minute) }} />
        {entries.map((e) => <i key={e.key} data-tone={MODULES[e.module].tone} title={`${hourOf(e.from)} ${e.title}`} style={{ left: at(e.from), width: at(e.to - e.from) }} />)}
        {!away && <span className="sun" style={{ left: at(minute) }} />}
        {[3, 6, 9, 12, 15, 18, 21].map((h) => <small key={h} style={{ left: at(h * 60) }}>{String(h).padStart(2, '0')}</small>)}
      </div>
    </header>
  );
}
