import { test, expect, on } from './test.js';

const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const columns = (keys) => {
  const all = { time: [], distance: [], latlng: [], altitude: [], heartrate: [], moving: [] };
  for (let i = 0; i <= 1000; i++) {
    all.time.push(i);
    all.distance.push(i * 3);
    all.latlng.push([51.5 + i / 50_000, -0.15 + Math.sin(i / 150) / 400]);
    all.altitude.push(20 + Math.sin(i / 100) * 5);
    all.heartrate.push(130 + Math.round(i / 50));
    all.moving.push(true);
  }
  return Object.fromEntries(keys.map((k) => [k, all[k]]));
};
const part = (distanceM, durationS, climbM = 2) => ({ distanceM, durationS, climbM });
const DETAILS = {
  elapsedS: 5000, calories: 640, device: 'Garmin watch',
  kilometres: [part(1000, 340), part(1000, 320, -3), part(1000, 345)],
  laps: [part(2000, 660), part(400, 110), part(600, 235)],
  track: columns(['time', 'distance', 'latlng', 'altitude', 'heartrate', 'moving']),
};

/** The newest long run came from Strava, which is played here together with the server of the map. */
async function fromStrava(page, details = () => ({ json: DETAILS })) {
  let id;
  await page.route('**/api/activities', async (route) => {
    const response = await route.fetch();
    const list = await response.json();
    const run = list.filter((a) => a.name === 'Long run').sort((a, b) => b.startTime.localeCompare(a.startTime))[0];
    id = run.id;
    await route.fulfill({ response, json: list.map((a) => (a === run ? { ...a, stravaId: '77', maxHr: 171 } : a)) });
  });
  await page.route('**/api/runs/77', (route) => route.fulfill(details()));
  await page.route('**/api/map/**', (route) => route.fulfill({ contentType: 'image/png', body: PIXEL }));
  return () => id;
}

/** How far, in pixels, each mark on the map lies from the route. */
const offRoute = (page) => page.evaluate(() => {
  const line = document.querySelector('.street-map .route');
  const toScreen = line.getScreenCTM();
  const length = line.getTotalLength();
  const points = Array.from({ length: 2001 }, (_, i) => line.getPointAtLength((length * i) / 2000).matrixTransform(toScreen));
  return [...document.querySelectorAll('.map-mark')].map((mark) => {
    const { x, y, width, height } = mark.getBoundingClientRect();
    return Math.round(Math.min(...points.map((p) => Math.hypot(p.x - x - width / 2, p.y - y - height / 2))));
  });
});

test('a run from Strava opens with its map, kilometres and charts', async ({ page }) => {
  await fromStrava(page);
  await on(page).go('/running');
  await expect(page.locator('.activities').getByRole('link')).toHaveCount(1); // the ones typed in by hand have nothing more to show
  await page.getByRole('link', { name: 'Long run' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Long run');
  await expect(page.locator('.street-map .route')).toHaveCount(1);
  await expect(page.locator('.map-km')).toHaveText(['1', '2']);
  await expect(page.locator('.street-map')).toContainText('OpenStreetMap contributors');
  await expect(page.locator('.stats')).toContainText('1:23:20 with breaks');
  await expect(page.locator('.stats')).toContainText('640 kcal');
  await expect(page.getByText('Recorded with Garmin watch.')).toBeVisible();

  // One place on all charts and on the map.
  const box = await page.locator('.run-charts .plot').first().boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.locator('.chart-tip')).toHaveCount(3);
  await expect(page.locator('.chart-tip b')).toHaveText([/^5:3\d$/, /^1[34]\d$/, /^[12]\d$/]);
  await expect(page.locator('.map-here')).toHaveCount(1);
  const marks = await offRoute(page);
  expect(marks).toHaveLength(5); // two kilometres, the start, the finish and the place that is pointed at
  expect(Math.max(...marks), `${marks} px from the route`).toBeLessThanOrEqual(2);

  const rows = page.locator('.parts tbody tr');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(1)).toContainText('5:20fastest\u22123 m');
  await rows.nth(1).hover();
  await expect(page.locator('.map-here')).toHaveCount(0);
  await expect(page.locator('.street-map .route-part')).toHaveCount(1);
  await page.getByRole('button', { name: 'Laps' }).click();
  await expect(rows.nth(1)).toContainText('0.4 km4:35fastest');

  await page.getByRole('link', { name: 'All activities' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Running');

  // The other ways to it: the window in which it is edited, and the plan of the week.
  await page.locator('.activities tr', { hasText: 'Strava' }).getByRole('button', { name: 'Edit: Long run' }).click();
  await page.getByRole('link', { name: 'Map, kilometres and charts' }).click();
  await expect(page.locator('.street-map .route')).toHaveCount(1);
  await expect(page.locator('dialog')).toHaveCount(0);
  await on(page).go('/training');
  await page.getByRole('button', { name: 'Previous week' }).click();
  await page.locator('.session.done', { hasText: 'Long run' }).getByRole('link', { name: 'Route' }).click();
  await expect(page.locator('.street-map .route')).toHaveCount(1);
});

test('without Strava or the map the rest of a run is still there', async ({ page, allowed }) => {
  allowed.push(/502/);
  let answer = { status: 502, json: { code: 'offline' } };
  const id = await fromStrava(page, () => answer);
  await page.route('**/api/map/**', (route) => route.fulfill({ status: 502, json: { code: 'offline' } }));
  await on(page).go('/running');
  await page.getByRole('link', { name: 'Long run' }).click();
  await expect(page.getByText('No answer. Check your internet connection.')).toBeVisible();
  await expect(page.locator('.stats')).toContainText('150 bpm');
  answer = { json: DETAILS };
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('.street-map .route')).toHaveCount(1);
  await expect(page.getByText('The streets could not be loaded')).toBeVisible();

  answer = { json: { ...DETAILS, laps: [], track: columns(['time', 'distance', 'heartrate']) } }; // on a treadmill
  await on(page).go(`/running?run=${id()}`);
  await expect(page.locator('.run-charts .chart')).toHaveCount(2);
  await expect(page.locator('.street-map')).toHaveCount(0);
  await expect(page.getByText('GPS was off')).toBeVisible();

  answer = { json: { elapsedS: null, calories: null, device: null, kilometres: [], laps: [], track: {} } };
  await on(page).go(`/running?run=${id()}`);
  await expect(page.getByText('This was typed into Strava')).toBeVisible();
});

test('on a phone the map of a run comes first', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 873 });
  const id = await fromStrava(page);
  await on(page).go('/running');
  await on(page).go(`/running?run=${id()}`);
  await expect(page.locator('.street-map .route')).toHaveCount(1);
  const inside = async (selector) => { const b = await page.locator(selector).first().boundingBox(); return b.x >= 0 && b.x + b.width <= 393; };
  for (const shown of ['.street-map', '.street-map .route', '.leaflet-control-attribution', '.leaflet-control-zoom']) expect(await inside(shown), shown).toBe(true);
  const top = async (selector) => (await page.locator(selector).first().boundingBox()).y;
  expect(await top('.street-map')).toBeLessThan(await top('.stats'));
  expect(await top('.stats')).toBeLessThan(await top('.parts'));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(393);

  // A kilometre stays marked after a press, also while the page is being left.
  await page.locator('.parts tbody tr').nth(1).click();
  await page.mouse.move(5, 5);
  await page.locator('.parts tbody tr').nth(1).dispatchEvent('click');
  await expect(page.locator('.street-map .route-part')).toHaveCount(1);
  await page.locator('.page-head').getByRole('link', { name: 'All activities' }).dispatchEvent('click');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Running');
});
