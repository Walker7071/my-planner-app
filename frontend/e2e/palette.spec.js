import { day } from './dates.js';
import { expect, on, test } from './test.js';

const open = async (page, text) => {
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox', { name: 'Find or add' }).fill(text);
};
const options = (page) => page.getByRole('option');

test('a task is added from a typed line, and can be taken back', async ({ page, api }) => {
  const { go, dialog, toast, undo } = on(page);
  await go('/');
  await open(page, 'Buy milk tomorrow 17:00 for 45 min #home !');
  await expect(options(page).first()).toContainText('Add task: Buy milk');
  for (const part of ['Tomorrow', '17:00', '45 min', 'Home', 'Important']) await expect(options(page).first()).toContainText(part);
  await page.keyboard.press('Enter');
  await expect(dialog).toHaveCount(0);
  await expect(toast).toContainText('Added: Buy milk, Tomorrow, 17:00');
  expect(await api.find('tasks', 'Buy milk')).toMatchObject({ dueDate: `${day(4)}T17:00:00`, durationMin: 45, category: 'Home', priority: 'HIGH' });
  await undo();
  await expect.poll(() => api.find('tasks', 'Buy milk')).toBeUndefined();
});

test('the full form opens filled in', async ({ page, api }) => {
  const { go, dialog } = on(page);
  await go('/tasks');
  await open(page, 'Water the plants every week');
  await options(page).filter({ hasText: 'Add with more details' }).click();
  await expect(dialog.getByLabel('What needs doing?')).toHaveValue('Water the plants');
  await expect(dialog.getByLabel('Repeat')).toHaveValue('WEEKLY');
  await dialog.getByLabel('Note').fill('Not the cactus');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toHaveCount(0);
  expect(await api.find('tasks', 'Water the plants')).toMatchObject({ dueDate: `${day(3)}T00:00:00`, repeat: 'WEEKLY', description: 'Not the cactus' });
});

test('an exam finds its subject, and the weight of today is corrected and not doubled', async ({ page, api }) => {
  const { go, dialog } = on(page);
  await go('/');
  await open(page, `exam databases ${day(12)} 9:00`);
  await page.keyboard.press('Enter');
  await expect(dialog).toHaveCount(0);
  const { id } = await api.find('courses', 'Databases');
  expect((await api('exams')).find((e) => e.startsAt === `${day(12)}T09:00:00`)).toMatchObject({ title: 'Databases', courseId: id, kind: 'EXAM' });
  for (const [typed, weight] of [['81.4 kg', 81.4], ['81,2 kg', 81.2]]) {
    await open(page, typed);
    await page.keyboard.press('Enter');
    await expect(dialog).toHaveCount(0);
    expect((await api('body')).filter((b) => b.date === day(3))).toMatchObject([{ weight }]);
  }
});

test('everything is found: with the arrows, without accents, and where it opens', async ({ page }) => {
  const { go, dialog, button } = on(page);
  await go('/');
  await button(/^Search/).click();
  await page.getByRole('combobox').fill('zielinska');
  await expect(options(page).first()).toContainText('Linear algebra');
  await page.getByRole('combobox').fill('push');
  await expect(options(page).filter({ hasText: 'Gym plan' })).toHaveCount(1);
  await page.keyboard.press('ArrowDown');
  await expect(options(page).nth(1)).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(options(page).last()).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('combobox').fill('phone bill');
  await page.keyboard.press('Enter');
  await expect(dialog.getByLabel('What needs doing?')).toHaveValue('Pay the phone bill');
  await page.keyboard.press('Escape');
  await open(page, 'backup');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/settings$/);
  await open(page, 'next friday');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`day=${day(12)}$`));
});

test('the field on Today understands the same words', async ({ page, api }) => {
  const { go, toast } = on(page);
  await go('/');
  const field = page.getByLabel('New task for this day');
  await field.fill('Laundry 19:00');
  await expect(page.locator('.inline-add .understood')).toHaveText('19:00');
  await field.press('Enter');
  await expect(field).toHaveValue('');
  expect((await api.find('tasks', 'Laundry')).dueDate).toBe(`${day(3)}T19:00:00`);
  await field.fill('Gift for Ann saturday');
  await field.press('Enter');
  await expect(toast).toContainText('Added: Gift for Ann, Saturday');
  expect((await api.find('tasks', 'Gift for Ann')).dueDate).toBe(`${day(6)}T00:00:00`);
});
