import { day } from './dates.js';
import { task } from './sample.js';
import { expect, on, test } from './test.js';

/** The hours with a real mouse. Columns count from 0 for Monday. */
const hours = (page) => {
  const middle = async (locator) => { const b = await locator.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, bottom: b.y + b.height }; };
  const spot = async (column, minute) => {
    const box = await page.locator('.hg-day').nth(column).boundingBox();
    const first = 24 - Number(await page.locator('.hour-grid').evaluate((e) => e.style.getPropertyValue('--hours')));
    return { x: box.x + box.width / 2, y: box.y + ((minute - first * 60) / (1440 - first * 60)) * box.height };
  };
  const carry = async (from, to) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 });
    await page.mouse.move(to.x, to.y, { steps: 4 });
  };
  return { middle, spot, carry, drag: async (from, to) => { await carry(from, to); await page.mouse.up(); } };
};
const H = 60;

test('a task is dragged to another day and hour, stretched, and put into the strip and back', async ({ page, api }) => {
  await api('tasks', task('Report', `${day(3)}T14:00:00`)); // an hour with nothing else in it
  const { go, chip, undo, toast, dialog } = on(page);
  const { middle, spot, drag, carry } = hours(page);
  const report = () => api.find('tasks', 'Report');
  await go('/calendar');
  await expect(page.locator('.hg-day')).toHaveCount(7);

  await drag(await middle(chip(/Report/)), await spot(4, 15 * H));
  await expect(toast).toContainText('14:30');
  await expect.poll(async () => (await report()).dueDate).toBe(`${day(5)}T14:30:00`);
  await expect(dialog).toHaveCount(0);
  await undo();
  await expect.poll(async () => (await report()).dueDate).toBe(`${day(3)}T14:00:00`);

  const held = await middle(chip(/Report/));
  await drag({ x: held.x, y: held.bottom - 4 }, await spot(2, 16.5 * H));
  await expect.poll(async () => (await report()).durationMin).toBe(150);

  await drag(await middle(chip(/Report/)), await middle(page.locator('.hg-strip').nth(5)));
  await expect.poll(async () => (await report()).dueDate).toBe(`${day(6)}T00:00:00`);
  await drag(await middle(page.locator('.hg-strip').getByRole('button', { name: 'Report' })), await spot(6, 11.25 * H));
  await expect.poll(async () => (await report()).dueDate).toBe(`${day(7)}T11:00:00`);

  await carry(await middle(chip(/Report/)), await spot(1, 13 * H));
  await page.keyboard.press('Escape');
  await page.mouse.up();
  expect((await report()).dueDate).toBe(`${day(7)}T11:00:00`);
});

test('a session moves in one week only and goes back to the plan', async ({ page, api }) => {
  const { go, chip, toast, dialog, button } = on(page);
  const { middle, spot, drag } = hours(page);
  const moves = async () => (await api.find('training-sessions', 'Intervals')).moves;
  await go('/calendar');
  await drag(await middle(chip(/Intervals/)), await spot(4, 19 * H));
  await expect(toast).toContainText('this week only');
  await expect.poll(moves).toMatchObject([{ date: day(3), toDate: day(5), startsAt: '18:30:00' }]);
  await button('Next week').click();
  await expect(page.locator('.hg-day').nth(2)).toContainText('Intervals');
  await expect(page.locator('.hg-day').nth(4)).not.toContainText('Intervals');
  await button('Previous week').click();
  await chip(/Intervals/).click();
  await expect(dialog.getByLabel('Hour')).toHaveValue('18:30');
  await dialog.getByRole('button', { name: 'Back to the plan' }).click();
  await expect.poll(async () => (await moves()).length).toBe(0);
});

test('a class cannot be dragged', async ({ page }) => {
  const { go, chip } = on(page);
  const { middle, spot, carry } = hours(page);
  let sent = 0;
  await go('/calendar');
  page.on('request', (r) => { if (r.method() !== 'GET') sent++; });
  const before = await chip(/Databases/).boundingBox();
  await carry(await middle(chip(/Databases/)), await spot(6, 12 * H));
  await expect(page.locator('.dragging')).toHaveCount(0);
  await page.mouse.up();
  expect(await chip(/Databases/).boundingBox()).toEqual(before);
  expect(sent).toBe(0);
});

test('an exam moves, and a repeating task that was moved once comes back on its usual day', async ({ page, api }) => {
  await api('tasks', task('Weekly review', `${day(2)}T11:00:00`, { repeat: 'WEEKLY' }));
  const { go, chip } = on(page);
  const { middle, spot, drag } = hours(page);
  await go('/calendar');
  await drag(await middle(chip(/Matrices test/)), await spot(4, 15.25 * H));
  await expect.poll(async () => (await api.find('exams', 'Matrices test')).startsAt).toBe(`${day(5)}T14:30:00`);
  await drag(await middle(chip(/Weekly review/)), await spot(2, 16 * H));
  await expect.poll(async () => (await api.find('tasks', 'Weekly review')).dueDate).toBe(`${day(3)}T15:30:00`);
  const moved = await api.find('tasks', 'Weekly review');
  await api(`tasks/${moved.id}`, { ...moved, status: 'DONE' }, 'PUT');
  expect((await api('tasks')).find((t) => t.title === 'Weekly review' && t.status !== 'DONE').dueDate).toBe(`${day(9)}T11:00:00`);
});

test('a press on an empty hour adds a task there', async ({ page, api }) => {
  const { go, dialog } = on(page);
  await go('/calendar');
  const empty = await hours(page).spot(0, 16 * H + 10);
  await page.mouse.click(empty.x, empty.y);
  await expect(dialog.getByLabel('Time', { exact: true })).toHaveValue('16:00');
  await dialog.getByLabel('What needs doing?').fill('Call the bank');
  await dialog.getByLabel('Length (min)').fill('30');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toHaveCount(0);
  expect(await api.find('tasks', 'Call the bank')).toMatchObject({ dueDate: `${day(1)}T16:00:00`, durationMin: 30 });
});

test('week and month change places, and the choice is remembered', async ({ page }) => {
  const { go, button } = on(page);
  await go('/calendar');
  await button('Month').click();
  await expect(page.locator('.month-day').first()).toBeVisible();
  await expect(page.locator('.hg-day')).toHaveCount(0);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('.hg-day')).toHaveCount(0);
  await button('Week').click();
  await expect(page.locator('.hg-day')).toHaveCount(7);
});

test('Today shows one day and turns day by day', async ({ page }) => {
  const { go, button } = on(page);
  await go('/');
  await expect(page.locator('.hg-day')).toHaveCount(1);
  await button('Next day').click();
  await expect(page).toHaveURL(new RegExp(`day=${day(4)}$`));
  await button('Previous day').click();
  await button('Previous day').click();
  await expect(page).toHaveURL(new RegExp(`day=${day(2)}$`));
  await button('Back to today').click();
  await page.getByRole('link', { name: 'Whole week' }).click();
  await expect(page).toHaveURL(new RegExp(`/calendar\\?day=${day(3)}$`));
});

test('names stay readable where things overlap', async ({ page, api }) => {
  await api('tasks', task('Prepare the presentation', `${day(3)}T13:00:00`, { durationMin: 240 }));
  await api('tasks', task('Meet the supervisor', `${day(3)}T15:00:00`, { durationMin: 60 }));
  await on(page).go('/calendar');
  // The third one in a pile still has most of the width of the day, and the name of the one below it lies above it.
  const [below, above, column] = await Promise.all([/Prepare the/, /Meet the/].map((n) => on(page).chip(n).boundingBox()).concat(page.locator('.hg-day').nth(2).boundingBox()));
  expect(above.width).toBeGreaterThan(column.width * 0.7);
  expect(above.y - below.y).toBeGreaterThan(40);
  // No text sticks out of its entry or lies under another one.
  const cut = await page.locator('.slot-text > b').evaluateAll((names) => names.filter((n) => { const line = parseFloat(getComputedStyle(n).lineHeight); return n.getBoundingClientRect().height < line - 1; }).map((n) => n.textContent));
  expect(cut).toEqual([]);
});
