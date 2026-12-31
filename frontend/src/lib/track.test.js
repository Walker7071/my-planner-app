import test from 'node:test';
import assert from 'node:assert/strict';
import { heartOf, lapsMatter, profile, readTrack, routeOf, valueAt, withPlaces } from './track.js';

/** 3 m every second for 1,200 m to the north, with a stop of a minute after 600 m. */
const columns = () => {
  const c = { time: [], distance: [], latlng: [], altitude: [], heartrate: [], moving: [] };
  for (let i = 0; i <= 400; i++) {
    c.time.push(i + (i > 200 ? 60 : 0));
    c.distance.push(i * 3);
    c.latlng.push([50 + i / 1000, 20]);
    c.altitude.push(200 + i / 10);
    c.heartrate.push(i < 200 ? 140 : 160);
    c.moving.push(i !== 201);
  }
  return c;
};
const near = (a, b, by = 0.01) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);

test('a stop does not make the pace slower', () => {
  const rows = profile(readTrack(columns()));
  assert.equal(rows.length, 31); // every 40 m
  assert.equal(rows[0].km, 0);
  assert.equal(rows.at(-1).km, 1.2);
  // 333.3 s for a kilometre; one second of the step after the stop is lost with it
  for (const r of rows) near(r.pace, 333.3, 12);
  assert.equal(rows[2].heart, 140);
  assert.equal(rows.at(-1).heart, 160);
  near(rows[15].height, 220);

  // a stop that the watch did not mark is known from the distance, also when there is no column for it
  for (const moving of [undefined, columns().moving.map(() => true)]) for (const r of profile(readTrack({ ...columns(), moving }))) near(r.pace, 333.3, 12);
});

test('places between two points of the track are found', () => {
  const track = readTrack(columns());
  assert.equal(track.length, 1200);
  near(valueAt(track, 'latlng', 4.5)[0], 50.0015, 1e-9);
  assert.deepEqual(valueAt(track, 'latlng', 5000), [50.4, 20]);
  assert.equal(routeOf(track, 0, 1200).length, 401);
  const middle = routeOf(track, 301, 599);
  near(middle[0][0], 50 + 301 / 3000, 1e-9);
  near(middle.at(-1)[0], 50 + 599 / 3000, 1e-9);
  assert.equal(heartOf(track, 0, 500), 140);
});

test('a run without GPS or a heart rate sensor is still a run', () => {
  const { distance, time } = columns();
  const track = readTrack({ distance, time });
  assert.equal(heartOf(track, 0, 1000), null);
  assert.deepEqual({ heart: profile(track)[3].heart, height: profile(track)[3].height }, { heart: null, height: null });
  assert.equal(readTrack({}), null);
  assert.equal(readTrack({ distance: [0, 0, 0], time: [0, 1, 2] }), null);
});

test('the quickest kilometre is found, and the rest at the end does not compete', () => {
  const rows = withPlaces([{ distanceM: 1000, durationS: 320 }, { distanceM: 1000, durationS: 300 }, { distanceM: 200, durationS: 50 }]);
  assert.deepEqual(rows.map((r) => [r.from, r.to, r.pace, r.best]), [[0, 1000, 320, false], [1000, 2000, 300, true], [2000, 2200, 250, false]]);
  assert.deepEqual(rows.map((r) => r.share), [300 / 320, 1, 1]);
  const intervals = withPlaces([[2000, 700], [400, 100], [5, 1], [200, 80], [400, 98], [1500, 540]].map(([distanceM, durationS]) => ({ distanceM, durationS })));
  assert.deepEqual(intervals.map((r) => r.best), [false, false, false, false, true, false]);
  assert.equal(withPlaces([{ distanceM: 800, durationS: 240 }])[0].best, false);
  assert.deepEqual(withPlaces([]), []);
});

test('laps are shown only when they differ from the kilometres', () => {
  const laps = (...metres) => metres.map((distanceM) => ({ distanceM }));
  assert.equal(lapsMatter(laps(5000)), false);
  assert.equal(lapsMatter(laps(1000, 1003, 420)), false);
  assert.equal(lapsMatter(laps(2000, 400, 200, 400)), true);
});
