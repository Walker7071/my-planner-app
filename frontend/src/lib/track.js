import { round } from './format.js';

// A run along the way, from the columns written by the watch (RunDetails.java). Distances are in metres.

/** Slower than this is standing around, not a pace. */
const SLOWEST = 1200;

/** Adds the time spent moving, so that waiting at a crossing does not count as slow running. Null without anything to draw. */
export function readTrack(columns) {
  const { distance, time, moving } = columns;
  if (!(distance?.length > 1) || distance.at(-1) <= 0) return null;
  const moved = [0];
  for (let i = 1; time && i < distance.length; i++) {
    const seconds = time[i] - time[i - 1];
    // The watch does not always say so: with auto-pause there is just a long gap between two points.
    const still = moving?.[i] === false || distance[i] - distance[i - 1] < 0.4 * seconds;
    moved.push(moved[i - 1] + (still ? 0 : seconds));
  }
  return { ...columns, moved: time && moved, length: distance.at(-1) };
}

/** Index of the last point at or before a distance. */
function indexAt({ distance }, metres) {
  let [low, high] = [0, distance.length - 1];
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (distance[middle] <= metres) low = middle;
    else high = middle - 1;
  }
  return low;
}

/** A number, or both of a place, at a distance; between two points it changes evenly. */
export function valueAt(track, column, metres) {
  const values = track[column];
  const i = indexAt(track, metres);
  if (i === values.length - 1) return values[i];
  const share = Math.max(0, (metres - track.distance[i]) / (track.distance[i + 1] - track.distance[i]));
  const between = (a, b) => a + (b - a) * share;
  return Array.isArray(values[i]) ? values[i].map((v, n) => between(v, values[i + 1][n])) : between(values[i], values[i + 1]);
}

/** The mean heart rate between two distances, or null without a sensor. */
export function heartOf(track, from, to) {
  const beats = track?.heartrate?.slice(indexAt(track, from), indexAt(track, to) + 1).filter(Boolean) ?? [];
  return beats.length ? Math.round(beats.reduce((a, b) => a + b, 0) / beats.length) : null;
}

/** The route between two distances. */
export const routeOf = (track, from, to) =>
  [valueAt(track, 'latlng', from), ...track.latlng.filter((_, i) => track.distance[i] > from && track.distance[i] < to), valueAt(track, 'latlng', to)];

/** Rows for the charts, at even distances. The pace is that of the 100 metres around, or more on a long run; otherwise GPS would make it jump. */
export function profile(track, points = 150) {
  const step = Math.max(40, track.length / points);
  const half = Math.max(50, step);
  return Array.from({ length: Math.floor(track.length / step) + 1 }, (_, i) => {
    const metres = i * step;
    const [from, to] = [Math.max(0, metres - half), Math.min(track.length, metres + half)];
    const pace = track.moved ? ((valueAt(track, 'moved', to) - valueAt(track, 'moved', from)) / (to - from)) * 1000 : null;
    return {
      metres, km: metres / 1000,
      pace: pace > 0 && pace <= SLOWEST ? pace : null,
      heart: heartOf(track, from, to),
      height: track.altitude ? round(valueAt(track, 'altitude', metres), 1) : null,
    };
  });
}

/** Where every part of a run starts and ends, its pace, and which one was the quickest; the short rest at the end does not compete. */
export function withPlaces(parts) {
  let end = 0;
  const rows = parts.filter((p) => p.distanceM > 0 && p.durationS > 0).map((p) => {
    const from = end;
    end += p.distanceM;
    return { ...p, from, to: end, pace: p.durationS / (p.distanceM / 1000) };
  });
  // An interval may be much shorter than the warm-up and still be the quickest lap; a button pressed twice may not.
  const rest = rows.length > 1 && rows.at(-1).distanceM < rows.at(-2).distanceM / 2 ? rows.at(-1) : null;
  const best = Math.min(...rows.filter((r) => r !== rest && r.distanceM >= 100).map((r) => r.pace));
  return rows.map((r) => ({ ...r, best: rows.length > 1 && r.pace === best, share: Math.min(1, best / r.pace) }));
}

/** Laps say nothing new when there is one, or when the watch made one after each kilometre. */
export const lapsMatter = (laps) => laps.length > 1 && laps.slice(0, -1).some((l) => Math.abs(l.distanceM - 1000) > 20);
