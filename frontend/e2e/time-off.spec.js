import { day } from './dates.js';
import { task } from './sample.js';
import { expect, on, test } from './test.js';

test('training that meets an exam is found and moved with one press', async ({ page, api }) => {
  await api('exams', { title: 'Late exam', kind: 'EXAM', startsAt: `${day(4)}T18:00:00`, courseId: null, room: null, notes: null });
  const { go, undo } = on(page);
  await go('/training');
  const clashes = page.locator('.clashes li');
  await expect(clashes).toHaveCount(1);
  await clashes.first().getByRole('button').click();
  await expect(clashes).toHaveCount(0);
  await expect.poll(async () => (await api.find('training-sessions', 'Pull + legs')).moves).toHaveLength(1);
  await undo();
  await expect(clashes).toHaveCount(1);
  await go('/calendar');
  await expect(page.locator('.slot.clash')).toHaveCount(1);
});

test('time off skips the training in it, except for what is brought back', async ({ page, api }) => {
  const { go, button, dialog, toast, undo } = on(page);
  await go('/training');
  await button('Time off').click();
  await dialog.getByLabel('First day').fill(day(3));
  await dialog.getByLabel('Last day').fill(day(4));
  await dialog.getByLabel('Why').selectOption('ILLNESS');
  await expect(dialog.locator('.off-list li')).toHaveCount(2);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('.count').first()).toHaveText('1 of 3 done');
  await page.locator('.session.skipped', { hasText: 'Intervals' }).getByRole('button', { name: 'Bring back' }).click();
  await expect(page.locator('.count').first()).toHaveText('1 of 4 done');
  await go('/calendar');
  const chip = page.locator('.hg-strip .event', { hasText: 'Illness' });
  await expect(chip).toHaveCount(2);
  await go('/training');
  await button('Time off').click();
  await dialog.getByLabel('First day').fill(day(4));
  await dialog.getByLabel('Last day').fill(day(9));
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(toast).toContainText('already time off');
  expect(await api('time-off')).toHaveLength(1);
  await page.keyboard.press('Escape');
  await go('/calendar');
  await chip.first().hover();
  await chip.first().locator('.slot-x').click();
  await expect(chip).toHaveCount(0);
  await undo();
  await expect(chip).toHaveCount(2);
});

test('a day with an evening task still has room for training', async ({ page, api }) => {
  await api('tasks', task('Dinner', `${day(4)}T18:30:00`));
  await on(page).go('/training');
  await expect(page.locator('.clashes li')).toHaveCount(0); // tasks give way, only classes and exams do not
});
