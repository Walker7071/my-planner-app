import { CalendarRange, ChartColumn, CircleCheck, Pause, Play, RotateCcw, Sun } from 'lucide-react';
import { Chart } from '../components/charts';
import Rings from '../components/Rings';
import { Button, Field, PageHead, Panel, Segmented, Stat, Stats } from '../components/ui';
import { useList } from '../lib/api';
import { formatDay, lastDays, today, weekDays } from '../lib/dates';
import { FOCUS_PRESETS, useFocusTimer } from '../lib/focus';
import { clock, fmt, hours, sum } from '../lib/format';

export default function FocusPage() {
  const timer = useFocusTimer();
  const sessions = useList('focus');
  const tasks = useList('tasks').filter((x) => x.status !== 'DONE');
  const minutes = (day) => sum(sessions.filter((s) => s.finishedAt.startsWith(day)), (s) => s.minutes);
  const total = timer.preset[timer.mode] * 60;
  const share = 1 - timer.left / total;
  const id = `${timer.preset.work}/${timer.preset.rest}`;

  return (
    <div className="page fit">
      <PageHead title="Focus" />
      <div className="focus grow">
        <Panel className="timer" tone={timer.mode === 'work' ? 'indigo' : 'mint'}>
          <Segmented label="Mode" value={timer.mode} onChange={timer.setMode} options={[{ id: 'work', label: 'Work' }, { id: 'rest', label: 'Break' }]} />
          <Rings className="timer-ring" thick={5} label={`${Math.round(share * 100)}% has passed`} rings={[{ key: 'time', share }]}>
            <span className="time" role="timer">{clock(timer.left)}</span>
            <span className="muted">{timer.running ? (timer.mode === 'work' ? 'Stay with it' : 'Take a break') : share ? 'Paused' : 'Ready'}</span>
          </Rings>
          <div className="timer-buttons">
            <Button primary onClick={timer.running ? timer.pause : timer.start}>{timer.running ? <Pause /> : <Play />}{timer.running ? 'Pause' : 'Start'}</Button>
            <Button onClick={timer.reset}><RotateCcw />Restart</Button>
          </div>
          <Segmented label="Length" value={id} options={FOCUS_PRESETS.map((p) => ({ id: `${p.work}/${p.rest}`, label: `${p.work} / ${p.rest} min` }))}
            onChange={(next) => timer.setPreset(FOCUS_PRESETS.find((p) => `${p.work}/${p.rest}` === next))} />
          <Field label="What are you working on?" list="focus-tasks" maxLength={255} value={timer.taskTitle} onChange={(e) => timer.setTaskTitle(e.target.value)} />
          <datalist id="focus-tasks">{tasks.map((x) => <option key={x.id} value={x.title} />)}</datalist>
        </Panel>
        <div className="stack">
            <Stats>
              <Stat icon={Sun} label="Today" value={hours(minutes(today()) * 60)} />
              <Stat icon={CalendarRange} label="This week" value={hours(sum(weekDays(today()), minutes) * 60)} />
              <Stat icon={CircleCheck} label="Sessions" value={fmt(sessions.length)} />
            </Stats>
          <Chart title="Minutes of focus, 14 days" icon={ChartColumn} data={lastDays(14).map((d) => ({ label: formatDay(d), value: minutes(d) }))}
            series={[{ key: 'value', name: 'min' }]} empty="Finish your first session and it will appear here." />
        </div>
      </div>
    </div>
  );
}
