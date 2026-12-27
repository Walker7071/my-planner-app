import { day } from './dates.js';
import { openNetwork } from './network.js';
import { task } from './sample.js';
import { test as base, expect, on } from './test.js';

// A middle-sized Android phone.
base.use({ viewport: { width: 393, height: 873 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

const test = base.extend({
  network: async ({ server }, use) => {
    const network = await openNetwork(server.url);
    await use(network);
    await network.close();
  },
  baseURL: ({ network }, use) => use(network.url),
});

const bar = (page) => page.locator('.phone-bar');
const reconnect = (page, network) => { network.mode = 'on'; return page.evaluate(() => window.dispatchEvent(new Event('online'))); };
/** Opens the planner and waits until the pages are kept for later. */
const start = async (page, address = '/') => {
  await on(page).go(address);
  await page.evaluate(() => navigator.serviceWorker.ready);
};

test('everything works without the computer and arrives there later', async ({ page, api, network, allowed }) => {
  allowed.push(/502|Failed to load/);
  const { go, button } = on(page);
  const books = await api.find('tasks', 'Return the books');
  const groceries = await api.find('tasks', 'Buy groceries');
  const before = (await api('workouts')).length;
  await start(page);
  await expect(page.locator('.sky')).toBeVisible();
  await expect(bar(page)).toHaveCount(0);

  network.mode = 'off';
  await go('/');
  await expect(page.locator('.sky')).toBeVisible();
  await expect(bar(page)).toContainText('Offline. You can use everything as usual.');
  await page.getByLabel('New task for this day').fill('Call the dentist');
  await page.getByLabel('New task for this day').press('Enter');
  await page.getByLabel('Weight in kilograms').fill('80.4');
  await page.locator('.weight-log').getByRole('button').click();
  await page.getByRole('button', { name: 'Stretching' }).click();
  await expect(page.getByRole('button', { name: 'Stretching' })).toHaveAttribute('aria-pressed', 'true');
  await expect(bar(page)).toContainText('3 changes wait for the computer.');

  // A workout, ticked off set by set, saved, and corrected while it is still only on the phone.
  await go('/training?start=Push');
  const bench = page.locator('.exercise', { hasText: 'Bench press' });
  await bench.getByRole('button', { name: 'Set 1 done' }).click();
  await expect(bench.locator('.set input').nth(1)).toHaveValue('6');
  await expect(page.locator('.rest-timer')).toBeVisible();
  await button('Save workout').click();
  await expect(page.locator('.toast')).toContainText('Workout saved'); // only then is it kept
  await go('/training?view=log');
  await expect(page.locator('.workout').first()).toContainText('82.5×6');
  await page.locator('.workout').first().getByRole('button', { name: 'Edit: Push' }).click();
  await page.locator('.set input').nth(1).fill('7');
  await button('Save workout').click();
  await expect(page.locator('.workout').first()).toContainText('82.5×7');

  // Two tasks were changed on both sides: the later change stays.
  await go('/tasks');
  await page.getByRole('button', { name: 'Edit: Return the books' }).click();
  await page.locator('dialog').getByLabel('What needs doing?').fill('Return the books (phone)');
  await page.locator('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('main')).toContainText('Return the books (phone)');
  await api(`tasks/${books.id}`, { ...books, title: 'Return the books (computer)' }, 'PUT');
  await api(`tasks/${groceries.id}`, { ...groceries, title: 'Buy groceries (computer)' }, 'PUT');
  await page.getByRole('button', { name: 'Edit: Buy groceries' }).click();
  await page.locator('dialog').getByLabel('What needs doing?').fill('Buy groceries (phone)');
  await page.locator('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('main')).toContainText('Buy groceries (phone)');
  await go('/');
  await expect(page.locator('main')).toContainText('Call the dentist');
  await expect(bar(page)).toContainText('7 changes wait');
  expect(await api.find('tasks', 'Call the dentist')).toBeUndefined();

  await reconnect(page, network);
  await expect(bar(page)).toHaveCount(0);
  await expect(page.locator('.toast')).toContainText('The computer had a newer version');
  await expect(page.locator('main')).toContainText('Call the dentist');
  expect(await api.find('tasks', 'Call the dentist')).toBeTruthy();
  expect(await api.find('tasks', 'Return the books (computer)')).toBeTruthy();
  expect(await api.find('tasks', 'Buy groceries (phone)')).toBeTruthy();
  expect((await api('body')).find((m) => m.date === day(3)).weight).toBe(80.4);
  expect((await api.find('habits', 'Stretching')).days).toContain(day(3));
  const workouts = await api('workouts');
  expect(workouts).toHaveLength(before + 1);
  expect(workouts.at(-1)).toMatchObject({ name: 'Push', date: day(3), sets: [{ exercise: 'Bench press', weight: 82.5, reps: 7 }] });

  // What was made on the phone has got the id of the computer by now.
  await go('/training?view=log');
  await page.locator('.workout').first().getByRole('button', { name: 'Delete: Push' }).click();
  await expect.poll(async () => (await api('workouts')).length).toBe(before);
});

test('an answer that gets lost makes no second task', async ({ page, api, network, allowed }) => {
  allowed.push(/Failed to load|ERR_/);
  await start(page);
  network.mode = 'lost';
  await page.getByLabel('New task for this day').fill('Only once');
  await page.getByLabel('New task for this day').press('Enter');
  await expect(bar(page)).toContainText('1 change waits');
  await expect.poll(async () => Boolean(await api.find('tasks', 'Only once'))).toBe(true);
  await reconnect(page, network);
  await expect(bar(page)).toHaveCount(0);
  expect((await api('tasks')).filter((t) => t.title === 'Only once')).toHaveLength(1);
  expect(network.seen.filter((r) => r === 'POST tasks').length).toBeGreaterThan(1);
});

test('what changes on the computer comes to the phone, and nothing else is fetched', async ({ page, api, network }) => {
  await start(page);
  await api('tasks', task('Written at the desk', `${day(3)}T00:00:00`));
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(page.locator('main')).toContainText('Written at the desk');
  // The reminders reach the server from the phone too, because no window may be open on the computer.
  await expect.poll(() => network.seen.includes('PUT reminders')).toBe(true);
  expect([...new Set(network.seen)].sort()).toEqual(['GET lists', 'PUT reminders']);
});

test('somebody else is not let in', async ({ page, network, allowed }) => {
  allowed.push(/403/);
  await start(page);
  network.login = 'someone@example.com';
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(bar(page)).toContainText('does not let this phone in');
  await page.evaluate(() => new Promise((resolve) => { const r = indexedDB.deleteDatabase('planner'); r.onsuccess = resolve; r.onblocked = resolve; }));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'The computer does not let this phone in' })).toBeVisible();
});

test('a swipe goes to the next day and back, a scroll does not', async ({ page }) => {
  await start(page);
  const swipe = (from, to) => page.locator('.day-rings').evaluate((el, [a, b]) => {
    const touch = ([x, y]) => new Touch({ identifier: 1, target: el, clientX: x, clientY: y });
    el.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [touch(a)], changedTouches: [touch(a)] }));
    el.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [touch(b)] }));
  }, [from, to]);
  await swipe([300, 400], [150, 410]);
  await expect(page).toHaveURL(new RegExp(`day=${day(4)}`));
  await swipe([100, 400], [260, 390]);
  await expect(page).not.toHaveURL(/day=/);
  await swipe([200, 400], [120, 700]);
  await swipe([5, 400], [200, 400]); // the back gesture of the phone
  await expect(page).not.toHaveURL(/day=/);
});

test('the settings on the phone hold only what belongs there', async ({ page, network }) => {
  await start(page, '/settings');
  await expect(page.locator('.panel h2')).toHaveText(['This phone', 'Goals', 'Theme']);
  await expect(page.locator('main')).toContainText('Connected with the computer');
  await page.getByLabel('Target weight (kg)').fill('77');
  await page.getByRole('button', { name: 'Save goals' }).click();
  await expect.poll(() => network.seen.includes('PUT settings')).toBe(true);
});

test('a new version of the program replaces the one kept on the phone', async ({ page, network, allowed }) => {
  allowed.push(/502|Failed to load/);
  await start(page);
  const kept = () => page.evaluate(() => caches.keys()).catch(() => null); // the page may just be loading again
  expect(await kept()).toHaveLength(1);
  network.version = 'next';
  await page.reload();
  await expect.poll(kept).toEqual(['planner-next']);
  await expect(page.locator('.sky')).toBeVisible();
  network.mode = 'off';
  await page.reload();
  await expect(page.locator('.sky')).toBeVisible();
});
