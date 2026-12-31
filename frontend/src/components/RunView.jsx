import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink, Flame, Footprints, Gauge, Heart, Milestone, Mountain, Route, Timer } from 'lucide-react';
import { api, errorText } from '../lib/api';
import { ACTIVITY_TYPES } from '../lib/catalog';
import { formatDay } from '../lib/dates';
import { clock, fmt, signed } from '../lib/format';
import { heartOf, lapsMatter, profile, readTrack, withPlaces } from '../lib/track';
import { Chart } from './charts';
import { Button, Empty, PageHead, Panel, Segmented, Stat, Stats } from './ui';

const RouteMap = lazy(() => import('./RouteMap'));

const speed = (pace) => `${fmt(3600 / pace, 1)}`;
const kmOf = (row) => `${fmt(row.km, 1)} km`;

/** One activity from Strava: its route, its kilometres and what changed along the way. The details are fetched when it is opened and forgotten afterwards. */
export default function RunView({ run }) {
  const { data, error, isFetching, refetch } = useQuery({ queryKey: ['run', run.stravaId], queryFn: () => api(`runs/${run.stravaId}`), staleTime: Infinity, gcTime: 3_600_000, retry: false });
  const track = useMemo(() => data && readTrack(data.track), [data]);
  const rows = useMemo(() => (track ? profile(track) : []), [track]);
  const [at, setAt] = useState(null); // the row under the pointer
  const [part, setPart] = useState(null);
  useEffect(() => { window.scrollTo(0, 0); }, []);

  const wheels = run.type === 'BIKE';
  const pace = run.distanceM > 0 && run.durationS > 0 ? run.durationS / (run.distanceM / 1000) : null;
  const day = formatDay(run.startTime, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const nothing = data && !track && !data.kilometres.length;
  const along = { kind: 'track', data: rows, titleOf: kmOf, at, onAt: setAt, part };

  return (
    <div className="page fit one-run">
      <PageHead title={run.name || ACTIVITY_TYPES.find((t) => t.id === run.type)?.label} note={`${day}, ${run.startTime.slice(11, 16)}`}>
        <a className="btn" href={`https://www.strava.com/activities/${run.stravaId}`} target="_blank" rel="noreferrer"><ExternalLink />View on Strava</a>
        <Link className="btn" to="/running"><ArrowLeft />All activities</Link>
      </PageHead>
      <Stats>
        {run.distanceM > 0 && <Stat icon={Route} label="Distance" value={fmt(run.distanceM / 1000, 2)} unit="km" />}
        <Stat icon={Timer} label="Time" value={clock(run.durationS)} note={data?.elapsedS > run.durationS + 30 && `${clock(data.elapsedS)} with breaks`} />
        {pace && <Stat icon={Gauge} label={wheels ? 'Speed' : 'Pace'} value={wheels ? speed(pace) : clock(pace)} unit={wheels ? 'km/h' : '/km'} />}
        {run.avgHr && <Stat icon={Heart} tone="pink" label="Heart rate" value={run.avgHr} unit="bpm" note={run.maxHr && `Highest: ${run.maxHr}`} />}
        {run.elevationM > 0 && <Stat icon={Mountain} tone="orange" label="Climbed" value={fmt(run.elevationM)} unit="m" />}
        {run.cadence && <Stat icon={Footprints} tone="purple" label="Cadence" value={run.cadence} unit="/min" />}
        {data?.calories && <Stat icon={Flame} tone="yellow" label="Energy" value={fmt(data.calories)} unit="kcal" />}
      </Stats>
      {nothing ? (
        <Panel className="grow"><Empty>This was typed into Strava, so there is no route and nothing more to show.</Empty></Panel>
      ) : !data ? (
        <Panel className="grow" aria-busy={isFetching}>
          {isFetching ? <Empty>Fetching the route from Strava…</Empty> : <Empty action={<Button onClick={() => refetch()}>Try again</Button>}>{errorText(error?.message)}</Empty>}
        </Panel>
      ) : (
        <div className={track?.latlng ? 'run-view grow' : 'run-view no-map grow'}>
          {track?.latlng && (
            <Panel className="map-panel">
              <Suspense fallback={<div className="street-map" />}><RouteMap track={track} at={at === null ? null : rows[at].metres} part={part} /></Suspense>
            </Panel>
          )}
          <Parts details={data} track={track} wheels={wheels} part={part} onPart={setPart} />
          {track && (
            <div className="run-charts">
              {rows.some((r) => r.pace) && (wheels
                ? <Chart {...along} title="Speed" icon={Gauge} data={rows.map((r) => ({ ...r, speed: r.pace && 3600 / r.pace }))} series={[{ key: 'speed', name: 'km/h' }]} least={4} />
                : <Chart {...along} title="Pace" icon={Gauge} format={clock} flip least={40} steps={[5, 10, 15, 30, 60, 120, 300, 600]} series={[{ key: 'pace', name: 'min/km' }]} goal={pace && { value: pace, name: 'Average' }} />)}
              {track.heartrate && <Chart {...along} title="Heart rate" icon={Heart} tone="pink" format={(v) => fmt(v)} least={20} series={[{ key: 'heart', name: 'bpm' }]} goal={run.avgHr && { value: run.avgHr, name: 'Average' }} />}
              {track.altitude && <Chart {...along} title="Elevation" icon={Mountain} tone="orange" format={(v) => fmt(v)} least={20} series={[{ key: 'height', name: 'm' }]} />}
            </div>
          )}
        </div>
      )}
      <p className="muted small run-note">{[run.notes, track && !track.latlng && 'GPS was off, so there is no map.', data?.device && `Recorded with ${data.device}.`].filter(Boolean).join(' ')}</p>
    </div>
  );
}

/** Every kilometre, or every lap when the watch was pressed; the longer the bar, the quicker it was. */
function Parts({ details, track, wheels, part, onPart }) {
  const [byLap, setByLap] = useState(false);
  const laps = lapsMatter(details.laps);
  const rows = withPlaces(byLap ? details.laps : details.kilometres);
  const same = (r) => part?.from === r.from && part?.to === r.to;
  const mouse = (act) => (e) => { if (e.pointerType === 'mouse') act(); };
  return (
    <Panel title={byLap ? 'Laps' : 'Kilometres'} icon={Milestone} className="parts"
      action={laps && <Segmented label="Show" value={byLap} onChange={(v) => { onPart(null); setByLap(v); }} options={[{ id: false, label: 'Kilometres' }, { id: true, label: 'Laps' }]} />}>
      {!rows.length ? <Empty>Strava has no parts of this activity.</Empty> : (
        <table>
          <thead><tr><th>{byLap ? 'Lap' : 'Km'}</th>{byLap && <th>Length</th>}<th className="grow">{wheels ? 'Speed' : 'Pace'}</th><th>Climb</th>{track?.heartrate && <th>Heart</th>}</tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.from} className={same(r) ? 'on' : undefined} onPointerEnter={mouse(() => onPart(r))} onPointerLeave={mouse(() => onPart(null))} onClick={() => onPart(same(r) ? null : r)}>
                <th scope="row">{byLap || r.distanceM > 980 ? i + 1 : fmt(r.distanceM / 1000, 1)}</th>
                {byLap && <td>{fmt(r.distanceM / 1000, 2)} km</td>}
                <td className="grow"><span className={r.best ? 'pace best' : 'pace'}><i style={{ width: `${r.share * 100}%` }} /><b>{wheels ? speed(r.pace) : clock(r.pace)}</b>{r.best && <small>fastest</small>}</span></td>
                <td>{r.climbM === null ? '–' : `${signed(r.climbM, 0)} m`}</td>
                {track?.heartrate && <td>{heartOf(track, r.from, r.to) ?? '–'}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}
