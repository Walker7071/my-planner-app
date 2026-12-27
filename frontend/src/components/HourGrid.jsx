import { useEffect, useRef, useState } from 'react';
import { Check, TriangleAlert, X } from 'lucide-react';
import { formatDay, today } from '../lib/dates';
import { ACTIVITY_ICONS, MODULES, activityTone } from '../lib/modules';
import { DAY, discardLabel, hourOf, layered } from '../lib/schedule';
import { useNow } from '../lib/useNow';

const STEP = 15; // minutes to which things snap
const SHORTEST = 30; // a shorter entry is drawn this long, so that its name can be read
const FIRST_HOUR = 6;
const snap = (minutes) => Math.round(minutes / STEP) * STEP;
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

const toneOf = (e) => (e.type ? activityTone(e.type) : MODULES[e.module].tone);
const looks = (e) => [e.planned && 'plan', e.missed && 'missed', e.finished && 'finished', e.done && 'done', e.movable && 'movable', e.live && 'live', e.clash && 'clash'].filter(Boolean).join(' ');

/** An entry as tall as its text needs, also right before midnight; `real` keeps its own hours. */
const drawn = (e) => {
  const from = Math.min(e.from, DAY - SHORTEST);
  return { ...e, from, to: Math.max(e.to, from + SHORTEST), real: e };
};

/**
 * Days as columns, hours as rows. Things without an hour lie in a strip above the hours. With a mouse an entry can be dragged
 * to another hour, day or to the strip, stretched by its lower edge and taken off by its cross; everything a press opens can be
 * changed and deleted there too, which is the way on a touch screen. The Delete key works on the entry in focus.
 */
export default function HourGrid({ days, entries, selected, onPick, onOpen, onAdd, onMove, onRemove }) {
  const box = useRef(null);
  const head = useRef(null);
  const body = useRef(null);
  const justDragged = useRef(false);
  const [drag, setDrag] = useState(null); // { entry, day, from, length }

  const first = Math.min(FIRST_HOUR, ...entries.filter((e) => e.from !== null).map((e) => Math.floor(e.from / 60)));
  const start = first * 60;
  const share = (minutes) => `${(minutes / (DAY - start)) * 100}%`;

  // In a low window the hours scroll; open at the present hour, not at dawn, and with the names of what is going on in sight.
  useEffect(() => {
    const { current: el } = box;
    const top = days.includes(today()) ? new Date().getHours() * 60 - 90 : 8 * 60;
    const minute = Math.min(top, ...entries.filter((e) => e.from !== null && e.from < top && e.from > top - 120 && e.to > top).map((e) => e.from - STEP));
    const column = body.current.querySelectorAll('.hg-day')[days.indexOf(selected)];
    if (column) el.scrollLeft = column.offsetLeft - body.current.firstChild.offsetWidth;
    el.scrollTop = Math.max(0, (minute - start) / (DAY - start)) * body.current.offsetHeight;
    // Only when the page opens: later the place stays where the reader left it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const minuteAt = (y) => {
    const { top, height } = body.current.getBoundingClientRect();
    return start + ((y - top) / height) * (DAY - start);
  };

  const grab = (e, entry, stretching) => {
    if (e.button !== 0 || e.pointerType === 'touch' || !entry.movable) return;
    e.stopPropagation();
    const [x0, y0] = [e.clientX, e.clientY];
    const held = entry.from === null ? STEP : minuteAt(y0) - entry.from;
    let to = null;

    const move = (ev) => {
      if (!to && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
      const view = box.current.getBoundingClientRect();
      const edge = head.current.getBoundingClientRect().bottom;
      if (ev.clientY > view.bottom - 24) box.current.scrollTop += 14;
      if (box.current.scrollTop > 0 && ev.clientY < edge + 24) box.current.scrollTop -= 14;
      if (stretching) {
        to = { day: entry.day, from: entry.from, length: clamp(snap(minuteAt(ev.clientY)) - entry.from, STEP, DAY - entry.from) };
      } else {
        const columns = [...body.current.querySelectorAll('.hg-day')].map((c) => c.getBoundingClientRect());
        const over = columns.findIndex((c) => ev.clientX < c.right);
        const from = ev.clientY < edge ? null : clamp(snap(minuteAt(ev.clientY) - held), Math.max(start, STEP), DAY - STEP);
        to = { day: days[over < 0 ? days.length - 1 : over], from, length: entry.length };
      }
      setDrag({ entry, ...to });
    };
    const finish = (save) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', drop);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', key);
      setDrag(null);
      if (!to) return;
      // The browser reports a press right after a drag; that one opens nothing.
      justDragged.current = true;
      setTimeout(() => { justDragged.current = false; }, 0);
      if (save) onMove(entry, to);
    };
    const drop = () => finish(true);
    const cancel = () => finish(false);
    const key = (ev) => { if (ev.key === 'Escape') cancel(); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', key);
  };

  const press = (e, action) => { e.stopPropagation(); if (!justDragged.current) action(); };
  const erase = (e, entry) => { if (e.key === 'Delete') onRemove(entry); };
  const addAt = (e, day) => onAdd(day, clamp(Math.floor(minuteAt(e.clientY) / 30) * 30, STEP, DAY - 30));

  const columns = days.map((day) => {
    const mine = entries.filter((e) => e.day === day && e.key !== drag?.entry.key);
    if (drag?.day === day) mine.push({ ...drag.entry, from: drag.from, to: drag.from === null ? null : Math.min(DAY, drag.from + drag.length), approx: false, when: undefined, live: true });
    const timed = mine.filter((e) => e.from !== null).sort((a, b) => a.from - b.from || a.to - b.to);
    return { day, loose: mine.filter((e) => e.from === null).sort((a, b) => Boolean(a.done) - Boolean(b.done)), slots: layered(timed.map(drawn)) };
  });

  return (
    <div ref={box} className={`hour-grid${drag ? ' dragging' : ''}${days.length > 1 ? ' many' : ''}`} style={{ '--days': days.length, '--hours': 24 - first }}>
      <div ref={head} className="hg-head">
        <span className="hg-any" aria-hidden="true">Any time</span>
        {columns.map(({ day, loose }) => (
          <div key={day} className={`hg-top${day === today() ? ' today' : ''}`}>
            {days.length > 1 && (
              <button type="button" className="week-date" aria-pressed={day === selected} onClick={() => onPick(day)} aria-label={formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}>
                <b>{Number(day.slice(8))}</b><small>{formatDay(day, { weekday: 'short' })}</small>
              </button>
            )}
            <div className="hg-strip">
              {loose.map((e) => {
                const Icon = e.type ? ACTIVITY_ICONS[e.type] : MODULES[e.module].icon;
                return (
                  <button key={e.key} type="button" data-tone={toneOf(e)} className={`event ${looks(e)}`} title={e.title} onPointerDown={(ev) => grab(ev, e)} onClick={(ev) => press(ev, () => onOpen(e))} onKeyDown={(ev) => erase(ev, e)}>
                    <Icon aria-hidden="true" /><span>{e.title}</span><Cross entry={e} onRemove={onRemove} />
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div ref={body} className="hg-body">
        <div className="hg-hours" aria-hidden="true">
          {Array.from({ length: 23 - first }, (_, i) => first + 1 + i).map((h) => <span key={h} style={{ top: share(h * 60 - start) }}>{String(h).padStart(2, '0')}:00</span>)}
        </div>
        {columns.map(({ day, slots }) => (
          <div key={day} className={`hg-day${day === selected && days.length > 1 ? ' selected' : ''}`} onClick={(ev) => press(ev, () => addAt(ev, day))}>
            {slots.map((e) => <Slot key={e.key} entry={e} top={share(e.from - start)} height={share(e.to - e.from)} onGrab={grab} onPress={(ev) => press(ev, () => onOpen(e.real))} onErase={(ev) => erase(ev, e.real)} onRemove={onRemove} />)}
            {day === today() && <NowLine start={start} share={share} />}
          </div>
        ))}
      </div>
    </div>
  );
}

/** For the mouse only; it lies inside a button, so it cannot be one itself. */
const Cross = ({ entry, onRemove }) => (
  <span className="slot-x" aria-hidden="true" title={discardLabel(entry)} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); onRemove(entry); }}><X /></span>
);

function Slot({ entry: e, top, height, onGrab, onPress, onErase, onRemove }) {
  const Icon = e.type ? ACTIVITY_ICONS[e.type] : MODULES[e.module].icon;
  const time = e.when ?? `${hourOf(e.real.from)}–${hourOf(e.real.to % DAY)}`;
  const long = e.clear;
  return (
    <button type="button" data-tone={toneOf(e)} className={`slot ${looks(e)}${e.level ? ' over' : ''}${long <= 45 ? ' low' : long <= 60 ? ' snug' : long >= 90 ? ' tall' : ''}`} title={[`${time} ${e.title}`, e.detail].filter(Boolean).join('\n')}
      style={{ top, height, left: `${e.left * 100}%`, width: `${e.width * 100}%`, zIndex: e.live ? undefined : e.level + 1, '--clear': e.clear / (e.to - e.from) }} onPointerDown={(ev) => onGrab(ev, e.real)} onClick={onPress} onKeyDown={onErase}>
      <span className="slot-text">
        <b><Icon aria-hidden="true" /><span>{e.title}</span>{(e.done || e.finished) && <Check aria-label="Done" />}{e.clash && <TriangleAlert aria-label="Clash" />}</b>
        <small>{e.missed ? `Missed, ${time}` : time}</small>
        {e.detail && e.kind !== 'task' && <small>{e.detail}</small>}
      </span>
      {e.sizable && !e.approx && <span className="slot-grip" onPointerDown={(ev) => onGrab(ev, e.real, true)} />}
      <Cross entry={e.real} onRemove={onRemove} />
    </button>
  );
}

function NowLine({ start, share }) {
  const now = useNow();
  const minute = now.getHours() * 60 + now.getMinutes();
  return minute < start ? null : <i className="now-line" style={{ top: share(minute - start) }} />;
}
