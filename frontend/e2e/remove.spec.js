import { day } from './dates.js';
import { task } from './sample.js';
import { expect, on, test } from './test.js';

const cross = async (chip) => { await chip.hover(); await chip.locator('.slot-x').click(); };

test('a session is skipped for one week, from the grid and from the list', async ({ page, api }) => {
  const { go, chip, toast, undo, button } = on(page);
  const moves = async () => (await api.find('training-sessions', 'Intervals')).moves;
  await go('/calendar');
  await cross(chip(/Intervals/));
  await expect(toast).toContainText('Intervals skipped on Wed');
  await expect.poll(moves).toMatchObject([{ date: day(3), skipped: true }]);
  await expect(chip(/Intervals/)).toHaveCount(0);
  await undo();
  await expect(chip(/Intervals/)).toBeVisible();
  await page.locator('.calendar > .panel').last().locator('li', { hasText: 'Intervals' }).hover();
  await button('Skip this week: Intervals').click();
  await expect(chip(/Intervals/)).toHaveCount(0);
  await button('Next week').click();
  await expect(chip(/Intervals/)).toBeVisible();
});

test('tasks go with the Delete key, and of a daily one only this day', async ({ page, api }) => {
  await api('tasks', task('Daily thing', `${day(3)}T13:00:00`, { repeat: 'DAILY' }));
  await api('tasks', task('Single thing', `${day(5)}T16:00:00`));
  const { go, chip, toast, undo } = on(page);
  await go('/calendar');
  await chip(/Single thing/).focus();
  await page.keyboard.press('Delete');
  await expect(chip(/Single thing/)).toHaveCount(0);
  await undo();
  await expect(chip(/Single thing/)).toBeVisible();
  await cross(chip(/Daily thing/));
  await expect(toast).toContainText('next on Thu');
  expect((await api.find('tasks', 'Daily thing')).dueDate).toBe(`${day(4)}T13:00:00`);
  await undo();
  await expect.poll(async () => (await api.find('tasks', 'Daily thing')).dueDate).toBe(`${day(3)}T13:00:00`);
});

test('one class is cancelled, the others stay, and the subject brings it back', async ({ page, api }) => {
  const { go, chip, dialog, button } = on(page);
  const cancelled = async () => (await api.find('courses', 'Databases')).cancelled;
  await go('/calendar');
  await chip(/Databases/).click();
  await dialog.getByRole('button', { name: 'Cancel this class' }).click();
  await expect(page.locator('.hg-day').getByRole('button', { name: /Databases/ })).toHaveCount(1);
  await expect.poll(cancelled).toMatchObject([{ date: day(1), startsAt: '08:15:00' }]);
  expect((await api.find('courses', 'Databases')).classes).toHaveLength(2);
  await go('/study');
  await button('Edit: Databases').click();
  await dialog.getByRole('button', { name: 'Bring back' }).click();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toHaveCount(0);
  expect(await cancelled()).toEqual([]);
});
