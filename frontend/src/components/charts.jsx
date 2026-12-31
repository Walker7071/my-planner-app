import { useId, useState } from 'react';
import { Table2 } from 'lucide-react';
import { daysBetween, addDays, formatDay } from '../lib/dates';
import { axisTicks, fmt } from '../lib/format';
import { useSize } from '../lib/useSize';
import { Empty, IconButton, Panel } from './ui';

const isSet = (v) => v !== null && v !== undefined;

/**
 * A chart panel with a legend (two series or more, or a goal) and a table with the same numbers.
 * data: [{ label, ...values }], for lines also `day` ("YYYY-MM-DD"), which places the point in time
 * series: [{ key, name, tone }], goal: { value, name }; without a tone a series has the colour of the panel
 * limit: the highest value there can be, when the scale should always reach it
 * steps: allowed distances between the axis ticks, for values such as minutes that do not divide by ten
 * top: anything that should stand above the chart
 * Bars stack. For lines, a series with `dots` shows single points instead of a line.
 * kind="track" is one line along a route: see Track for what else it takes.
 */
export function Chart({ title, icon, tone, kind = 'bar', data, series, goal, limit, format = (v) => fmt(v, 1), titleOf, steps, empty, action, top, className = '', ...more }) {
  const [asTable, setAsTable] = useState(false);
  const hasData = data.some((row) => series.some((s) => row[s.key]));
  const Plot = { bar: Bars, line: Lines, track: Track }[kind];

  return (
    <Panel
      title={title} icon={icon} tone={tone}
      className={`chart ${className}`}
      action={<span className="panel-tools">{action}{hasData && <IconButton icon={Table2} label={asTable ? 'Show chart' : 'Show table'} aria-pressed={asTable} onClick={() => setAsTable(!asTable)} />}</span>}
    >
      {top}
      {!hasData ? <Empty>{empty ?? 'No data for this period.'}</Empty> : asTable ? (
        <div className="table-wrap chart-table" tabIndex={0}>
          <table>
            <thead><tr><th>Period</th>{series.map((s) => <th key={s.key}>{s.name}</th>)}</tr></thead>
            <tbody>
              {[...data].reverse().filter((row) => series.some((s) => row[s.key])).map((row, i) => (
                <tr key={i}><td>{titleOf ? titleOf(row) : row.label}</td>{series.map((s) => <td key={s.key}>{row[s.key] ? format(row[s.key]) : '–'}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          {(series.length > 1 || goal) && (
            <ul className="legend">
              {series.length > 1 && series.map((s) => <li key={s.key}><i data-tone={s.tone} className={kind === 'bar' ? 'key' : s.dots ? 'point' : 'curve'} />{s.name}</li>)}
              {goal && <li><i className="dash" />{goal.name} {format(goal.value)}</li>}
            </ul>
          )}
          <Plot title={title} data={data} series={series} goal={goal} limit={limit} format={format} titleOf={titleOf} steps={steps} {...more} />
        </>
      )}
    </Panel>
  );
}

/** Shared frame: measures itself, draws the axis, the goal and the tooltip. `draw` gets the geometry. */
function Plot({ title, max, min = 0, flip, goal, format, steps, xLabels, tip, onPoint, draw }) {
  const [ref, { width, height, rem }] = useSize();
  const ticks = axisTicks(min, max, steps);
  const [low, high] = [ticks[0], ticks.at(-1)];
  const left = Math.max(...ticks.map((v) => format(v).length)) * 0.5 * rem + 0.8 * rem;
  const box = { left, top: 0.6 * rem, right: width - 0.4 * rem, bottom: height - 1.8 * rem, rem };
  box.width = box.right - box.left;
  box.height = box.bottom - box.top;
  const y = (v) => box.bottom - (flip ? high - v : v - low) / (high - low) * box.height;
  const move = (e) => onPoint(e.clientX - ref.current.getBoundingClientRect().left, box);
  const at = tip?.(box);

  return (
    <div ref={ref} className="plot" onPointerMove={move} onPointerDown={move} onPointerLeave={() => onPoint(null)}>
      {box.width > 0 && box.height > 0 && (
        <svg width={width} height={height} role="img" aria-label={`${title}. The table button shows the numbers.`}>
          {ticks.map((v) => (
            <g key={v}>
              <line className="grid" x1={box.left} x2={box.right} y1={y(v)} y2={y(v)} />
              <text className="tick-y" x={left - 0.6 * rem} y={y(v)} dy="0.35em">{format(v)}</text>
            </g>
          ))}
          {draw(box, y)}
          {goal && <line className="goal" x1={box.left} x2={box.right} y1={y(goal.value)} y2={y(goal.value)} />}
          {xLabels(box).map(({ x, text }) => <text key={x} className="tick-x" x={Math.max(box.left + 1.3 * rem, Math.min(box.right - 1.3 * rem, x))} y={height - 0.3 * rem}>{text}</text>)}
        </svg>
      )}
      {at && (
        <div className={`chart-tip${at.x > width / 2 ? ' before' : ''}`} style={{ left: at.x, top: box.top }}>
          <span>{at.title}</span>
          {at.rows.map((r) => <div key={r.name}><i data-tone={r.tone} /><b>{format(r.value)}</b> {r.name}</div>)}
        </div>
      )}
    </div>
  );
}

/** The gradients of a chart; a stop takes its colour from the tone of its series, or else from the panel. */
const Gradients = ({ id, series, stops, ...axis }) => (
  <defs>
    {series.map((s) => (
      <linearGradient key={s.key} id={id + s.key} data-tone={s.tone} x1="0" y1="0" x2="0" y2="1" {...axis}>
        {stops.map((name, i) => <stop key={name} offset={i} className={name} />)}
      </linearGradient>
    ))}
  </defs>
);

/** A bar with a round top that stands flat on what is below it. */
const barPath = (x, y, w, h, r) => {
  const c = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + c}Q${x},${y} ${x + c},${y}H${x + w - c}Q${x + w},${y} ${x + w},${y + c}V${y + h}Z`;
};

function Bars({ title, data, series, goal, limit, format, titleOf, steps }) {
  const id = useId();
  const [active, setActive] = useState(null);
  const total = (row) => series.reduce((sum, s) => sum + (row[s.key] ?? 0), 0);
  const band = (box) => box.width / data.length;

  return (
    <Plot
      title={title} goal={goal} format={format} steps={steps} max={limit ?? Math.max(goal?.value ?? 0, ...data.map(total))}
      onPoint={(x, box) => setActive(x === null || x < box.left || x > box.right ? null : Math.min(data.length - 1, Math.floor((x - box.left) / band(box))))}
      tip={(box) => active !== null && data[active] && {
        x: box.left + (active + 0.5) * band(box), title: titleOf ? titleOf(data[active]) : data[active].label,
        rows: series.map((s) => ({ name: s.name, tone: s.tone, value: data[active][s.key] ?? 0 })),
      }}
      xLabels={(box) => {
        const every = Math.ceil((3.8 * box.rem) / band(box));
        return data.map((row, i) => ({ x: box.left + (i + 0.5) * band(box), text: row.label })).filter(({ x }, i) => (data.length - 1 - i) % every === 0 && (x > box.left + 1.2 * box.rem || every === 1));
      }}
      draw={(box, y) => {
        const width = Math.min(band(box) * 0.64, 2.6 * box.rem);
        return (
          <>
            <Gradients id={id} series={series} stops={['stop-1', 'stop-2']} />
            {active !== null && <rect className="column" x={box.left + active * band(box)} y={box.top - 0.3 * box.rem} width={band(box)} height={box.height + 0.3 * box.rem} rx={0.5 * box.rem} />}
            {data.map((row, i) => {
              const x = box.left + (i + 0.5) * band(box) - width / 2;
              const parts = series.filter((s) => row[s.key]);
              let sum = 0;
              return (
                <g key={i} className={active !== null && active !== i ? 'bar faded' : 'bar'} style={{ '--i': i / data.length }}>
                  {!parts.length && <rect className="none" x={x} y={box.bottom - 0.2 * box.rem} width={width} height={0.2 * box.rem} rx={0.1 * box.rem} />}
                  {parts.map((s, n) => {
                    const from = y(sum) - (n ? 2 : 0); // a gap between the parts of a bar
                    sum += row[s.key];
                    const height = Math.max(2, from - y(sum));
                    return <path key={s.key} d={barPath(x, from - height, width, height, (n === parts.length - 1 ? 0.5 : 0.12) * box.rem)} fill={`url(#${id}${s.key})`} />;
                  })}
                </g>
              );
            })}
          </>
        );
      }}
    />
  );
}

/** A smooth line through all points that never swings above or below them (monotone cubic). */
function smooth(points) {
  if (points.length < 3) return points.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join('');
  const slope = points.slice(1).map(([x, y], i) => (y - points[i][1]) / (x - points[i][0] || 1));
  const tangent = points.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === points.length - 1) return slope[i - 1];
    return slope[i - 1] * slope[i] <= 0 ? 0 : (2 * slope[i - 1] * slope[i]) / (slope[i - 1] + slope[i]);
  });
  return points.slice(1).reduce((path, [x, y], i) => {
    const [px, py] = points[i];
    const third = (x - px) / 3;
    return `${path}C${px + third},${py + tangent[i] * third} ${x - third},${y - tangent[i + 1] * third} ${x},${y}`;
  }, `M${points[0].join(',')}`);
}

function Lines({ title, data, series, goal, format, titleOf, steps }) {
  const id = useId();
  const [active, setActive] = useState(null);
  const values = data.flatMap((row) => series.map((s) => row[s.key])).filter(isSet);
  if (goal) values.push(goal.value);
  let [min, max] = [Math.min(...values), Math.max(...values)];
  // One measurement, or nearly equal ones, should not fill the whole height.
  const room = Math.max(0, 0.02 * max - (max - min)) / 2;
  [min, max] = [min - room, max + room];
  const [first, last] = [data[0].day, data.at(-1).day];
  const span = Math.max(1, daysBetween(first, last));
  const xOf = (row, box) => (first === last ? box.left + box.width / 2 : box.left + 0.5 * box.rem + (daysBetween(first, row.day) / span) * (box.width - box.rem));
  const nearest = (x, box) => data.reduce((best, row, i) => (Math.abs(xOf(row, box) - x) < Math.abs(xOf(data[best], box) - x) ? i : best), 0);

  return (
    <Plot
      title={title} goal={goal} format={format} steps={steps} min={min} max={max}
      onPoint={(x, box) => setActive(x === null ? null : nearest(x, box))}
      tip={(box) => active !== null && data[active] && {
        x: xOf(data[active], box), title: titleOf ? titleOf(data[active]) : data[active].label,
        rows: series.filter((s) => isSet(data[active][s.key])).map((s) => ({ name: s.name, tone: s.tone, value: data[active][s.key] })),
      }}
      xLabels={(box) => {
        const count = Math.max(1, Math.min(span, Math.floor(box.width / (5.5 * box.rem))));
        const days = first === last ? [first] : Array.from({ length: count + 1 }, (_, i) => addDays(first, Math.round((i * span) / count)));
        const long = span > 300;
        return days.map((day) => ({ x: xOf({ day }, box), text: formatDay(day, long ? { month: 'short', year: '2-digit' } : undefined) }));
      }}
      draw={(box, y) => {
        const row = active !== null ? data[active] : null;
        return (
          <>
            <Gradients id={`${id}area`} series={series} stops={['area-1', 'area-2']} />
            {row && <line className="cross" x1={xOf(row, box)} x2={xOf(row, box)} y1={box.top} y2={box.bottom} />}
            {series.map((s) => {
              // Two values on one day stand on the same spot, so the line takes the later one.
              const points = [...new Map(data.filter((r) => isSet(r[s.key])).map((r) => [r.day, [xOf(r, box), y(r[s.key])]])).values()];
              const path = smooth(points);
              const [endX, endY] = points.at(-1) ?? [];
              if (s.dots) return <g key={s.key} data-tone={s.tone}>{data.filter((r) => isSet(r[s.key])).map((r, i) => <circle key={i} className="point" cx={xOf(r, box)} cy={y(r[s.key])} r={Math.min(0.2 * box.rem, box.width / data.length / 3 + 1)} />)}</g>;
              return (
                <g key={s.key} data-tone={s.tone}>
                  <path className="area" d={`${path}V${box.bottom}H${points[0]?.[0]}Z`} fill={`url(#${id}area${s.key})`} />
                  <path className="curve" d={path} strokeWidth={0.17 * box.rem} />
                  {points.length > 1 && points.length <= 40 && series.length === 1 && points.map(([x, cy]) => <circle key={x} className="knot" cx={x} cy={cy} r={0.17 * box.rem} />)}
                  {points.length > 0 && <circle className="end" cx={endX} cy={endY} r={0.32 * box.rem} />}
                </g>
              );
            })}
            {row && series.filter((s) => isSet(row[s.key])).map((s) => <circle key={s.key} data-tone={s.tone} className="end" cx={xOf(row, box)} cy={y(row[s.key])} r={0.36 * box.rem} />)}
          </>
        );
      }}
    />
  );
}

/**
 * One value along a route; `row.km` places it. `flip`: the lowest value on top, because a quick pace is a small number.
 * `least`: how much the scale spans at least, so that a flat run does not look like the Alps. The row that is pointed at (`at`)
 * belongs to the page, so all its charts and the map show the same place. `part`: a stretch to be stressed.
 */
function Track({ title, data, series: [line], goal, format, titleOf, steps, flip, least, at, onAt, part }) {
  const id = useId();
  const rows = data.filter((r) => isSet(r[line.key]));
  const values = rows.map((r) => r[line.key]);
  const room = Math.max(0, least - (Math.max(...values) - Math.min(...values))) / 2;
  const total = data.at(-1).km;
  const xOf = (km, box) => box.left + (Math.min(km, total) / total) * box.width;
  const row = at === null ? null : data[at];

  return (
    <Plot
      title={title} goal={goal} format={format} steps={steps} flip={flip} min={Math.min(...values) - room} max={Math.max(...values) + room}
      onPoint={(x, box) => onAt(x === null || x < box.left - box.rem ? null : Math.max(0, Math.min(data.length - 1, Math.round(((x - box.left) / box.width) * (data.length - 1)))))}
      tip={(box) => row && isSet(row[line.key]) && { x: xOf(row.km, box), title: titleOf(row), rows: [{ name: line.name, value: row[line.key] }] }}
      xLabels={(box) => axisTicks(0, total, [0.2, 0.5, 1, 2, 5, 10, 20, 50]).filter((km) => km > 0 && km <= total).map((km) => ({ x: xOf(km, box), text: `${km} km` }))}
      draw={(box, y) => {
        const points = rows.map((r) => [xOf(r.km, box), y(r[line.key])]);
        const path = smooth(points);
        return (
          <>
            <Gradients id={id} series={[line]} stops={['area-1', 'area-2']} />
            {part && <rect className="column" x={xOf(part.from / 1000, box)} y={box.top} width={Math.max(0, xOf(part.to / 1000, box) - xOf(part.from / 1000, box))} height={box.height} />}
            <path className="area" d={`${path}V${box.bottom}H${points[0][0]}Z`} fill={`url(#${id}${line.key})`} />
            <path className="curve" d={path} strokeWidth={0.14 * box.rem} />
            {row && <line className="cross" x1={xOf(row.km, box)} x2={xOf(row.km, box)} y1={box.top} y2={box.bottom} />}
            {row && isSet(row[line.key]) && <circle className="end" cx={xOf(row.km, box)} cy={y(row[line.key])} r={0.32 * box.rem} />}
          </>
        );
      }}
    />
  );
}

/** Small counts side by side; the longest bar is the biggest count. */
export function Rank({ rows }) {
  const most = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="rank">
      {rows.map((r) => <li key={r.label}><span>{r.label}</span><span className="bar-track"><i style={{ width: `${(r.value / most) * 100}%` }} /></span><b>{r.value}</b></li>)}
    </ul>
  );
}
