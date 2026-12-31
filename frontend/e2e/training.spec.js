import { day } from './dates.js';
import { expect, on, test } from './test.js';

const card = (page, name) => page.locator('.exercise', { hasText: name });
const input = (page, name, n) => card(page, name).locator('.set input').nth(n);

test('a session is left out of the week and brought back', async ({ page, api }) => {
  const { go, button } = on(page);
  await go('/training');
  await expect(page.locator('.count').first()).toHaveText('1 of 5 done');
  await page.locator('.session', { hasText: 'Long run' }).hover();
  await button('Skip this week: Long run').click();
  await expect(page.locator('.count').first()).toHaveText('1 of 4 done');
  await expect(page.locator('.session.skipped')).toContainText('Skipped this week');
  await button('Bring back').click();
  await expect(page.locator('.count').first()).toHaveText('1 of 5 done');
  await expect.poll(async () => (await api.find('training-sessions', 'Long run')).moves).toEqual([]);
});

test('a workout knows what to lift, times the rest and is ticked off in the plan', async ({ page, api }) => {
  const { go, button, toast } = on(page);
  const before = (await api('workouts')).length;
  await go('/training');
  await page.locator('.panel', { hasText: 'Overhead press' }).getByRole('link', { name: 'Start' }).click();
  await expect(input(page, 'Bench press', 0)).toHaveValue('82.5');
  await expect(input(page, 'Overhead press', 0)).toHaveValue('42.5');
  await expect(card(page, 'Bench press')).toContainText('Today 82.5 kg. Every set reached 8 last time, so 2.5 kg more');
  await expect(card(page, 'Overhead press')).toContainText('Under 8 reps last time, so 2.5 kg less');

  // The rest starts with the reps, runs in the menu and covers nothing.
  const rest = page.locator('.rest-timer');
  await input(page, 'Bench press', 1).pressSequentially('8');
  await expect(rest).toContainText(/[23]:\d\d/);
  await expect(page.locator('.nav .rest-timer')).toHaveCount(1);
  await page.clock.runFor(60_000);
  await expect(rest).toContainText(/1:5\d|2:00/);
  await button('+30 s').click();
  await expect(rest).toContainText(/2:[23]\d/);
  await page.locator('.nav').getByRole('link', { name: 'Weight' }).click();
  await expect(rest).toBeVisible();
  await page.locator('.nav').getByRole('link', { name: 'Training' }).click();
  await page.getByRole('link', { name: 'Continue workout' }).click();
  await expect(input(page, 'Bench press', 1)).toHaveValue('8');
  await page.clock.runFor(152_000);
  await expect(rest).toHaveCount(0);
  await expect(toast).toContainText('Rest is over');

  // The other sets take a new weight over, a done one keeps its own.
  await input(page, 'Bench press', 2).fill('85');
  await expect(input(page, 'Bench press', 0)).toHaveValue('82.5');
  await expect(input(page, 'Bench press', 4)).toHaveValue('85');

  // A plank is held: one field, in seconds, also written as minutes.
  await expect(card(page, 'Plank')).toContainText('Last time: 40 s, 30 s');
  await expect(card(page, 'Plank')).toContainText('Aim for 45 s in every set.');
  await expect(card(page, 'Plank').locator('.set input')).toHaveCount(2);
  await expect(input(page, 'Plank', 0)).toHaveAttribute('placeholder', '30-45');
  await input(page, 'Plank', 0).fill('45');
  await expect(rest).toContainText(/1:00|0:59/);
  await button('Skip the rest').click();
  await input(page, 'Plank', 1).fill('1:10');

  await button('Save workout').click();
  await expect(page.locator('.plan-week, .gym').first()).toBeVisible();
  await expect(rest).toHaveCount(0);
  const all = await api('workouts');
  expect(all).toHaveLength(before + 1);
  expect(all.at(-1)).toMatchObject({ name: 'Push', date: day(3), sets: [{ exercise: 'Bench press', weight: 82.5, reps: 8 }, { exercise: 'Plank', reps: 0, seconds: 45 }, { exercise: 'Plank', reps: 0, seconds: 70 }] });
  await go('/training');
  await expect(page.locator('.session.done', { hasText: 'Push' })).toHaveCount(1);
});

test('a saved workout is edited and repeated, and records show seconds', async ({ page, api }) => {
  const { go, button } = on(page);
  await go('/training?view=log');
  await expect(page.locator('tr', { hasText: 'Plank' })).toContainText('40 s');
  await page.getByLabel('Exercise on the chart').selectOption('Plank');
  await expect(page.getByRole('heading', { name: 'Longest hold' })).toBeVisible();
  await page.getByLabel('Exercise on the chart').selectOption('Pull-ups');
  await expect(page.getByRole('heading', { name: 'Most reps in a set' })).toBeVisible();
  await page.locator('.workout').first().hover();
  await button('Edit: Pull + legs').click();
  await input(page, 'Deadlift', 1).fill('6');
  await button('Save workout').click();
  await expect(page.locator('.workout').first()).toContainText('120×6');
  await page.locator('.workout').nth(1).hover();
  await button('Repeat: Push').click();
  await expect(input(page, 'Plank', 0)).toHaveValue('40');
  page.once('dialog', (d) => d.accept());
  await button('Discard').click();
  await expect(page.locator('.gym')).toBeVisible();
  expect(await api('workouts')).toHaveLength(6);
});

test('an exercise done with one side at a time counts twice, everywhere and also in what was saved', async ({ page, api }) => {
  const { go, button, dialog } = on(page);
  const first = page.locator('.workout').first();
  await go('/training?view=log');
  await expect(first).toContainText('1,800 kg');
  await first.hover();
  await button('Edit: Pull + legs').click();
  await expect(page.locator('.editor-foot')).toContainText('1,800 kg');
  await card(page, 'Deadlift').getByRole('button', { name: 'Counted once' }).click();
  await expect(dialog).toContainText('120 kg × 5 counts as 600 kg');
  await dialog.getByRole('switch', { name: 'One side at a time' }).check();
  await expect(dialog).toContainText('counts as 1,200 kg');
  await dialog.getByRole('switch', { name: 'A dumbbell in each hand' }).check();
  await expect(dialog).toContainText('counts as 2,400 kg');
  await dialog.getByRole('switch', { name: 'A dumbbell in each hand' }).uncheck();
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(card(page, 'Deadlift')).toContainText('× 2, each side');
  await expect(page.locator('.editor-foot')).toContainText('3,600 kg');
  await button('Cancel').click();
  await expect(first).toContainText('3,600 kg');
  await expect(first).toContainText('Deadlift each side');
  await expect(page.locator('tr', { hasText: 'Deadlift' })).toContainText('120 kg × 5'); // a record stays what was lifted at once
  expect((await api('settings'))['lift.Deadlift']).toBe('side');
});

test('the next weight is one that the gym has', async ({ page, api }) => {
  const { go, button, dialog } = on(page);
  await go('/training');
  const next = page.locator('tr', { hasText: 'Deadlift' }).locator('.next-weight');
  await expect(next).toHaveText('122.5 kg');
  await next.getByRole('button').click();
  await expect(dialog).toContainText('After 120 kg comes 122.5 kg.');
  await dialog.getByLabel('The weight goes up by').selectOption('5');
  await expect(dialog).toContainText('After 120 kg comes 125 kg.');
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(next).toHaveText('125 kg');

  // In a workout the sets still to be done follow, a done one and a typed weight stay.
  await go('/training?start=Pull %2B legs');
  await expect(input(page, 'Deadlift', 4)).toHaveValue('125');
  await card(page, 'Deadlift').getByRole('button', { name: 'Set 1 done' }).click();
  await card(page, 'Deadlift').getByRole('button', { name: 'Counted once' }).click();
  await dialog.getByLabel('The weight goes up by').selectOption('10');
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(input(page, 'Deadlift', 0)).toHaveValue('125');
  await expect(input(page, 'Deadlift', 2)).toHaveValue('130');
  await expect(card(page, 'Deadlift')).toContainText('so 10 kg more');
  expect((await api('settings'))['step.Deadlift']).toBe('10');
  page.once('dialog', (d) => d.accept());
  await button('Discard').click();
});

test('only a workout with something in it waits to be continued', async ({ page, api }) => {
  const { go, button } = on(page);
  const resume = page.getByRole('link', { name: /^Continue/ });
  const draft = (value) => page.evaluate((v) => localStorage.setItem('workoutDraft', JSON.stringify(v)), value);
  const plain = { startedAt: null, durationMin: '', notes: '' };
  const bench = (reps) => [{ exercise: 'Bench press', sets: [{ weight: '80', reps, seconds: '' }] }];
  await go('/training');
  await draft({ ...plain, date: day(0), name: '', exercises: [] }); // started days ago and forgotten
  await go('/training');
  await expect(page.locator('.session').first()).toBeVisible();
  await expect(resume).toHaveCount(0);
  await draft({ ...plain, date: day(3), name: 'Push', exercises: bench('') });
  await go('/training');
  await expect(resume).toHaveText('Continue workout');
  await api('workouts', { name: 'Push', date: day(3), durationMin: 60, notes: null, sets: [{ exercise: 'Bench press', weight: 80, reps: 8 }] }); // on the phone
  await go('/training');
  await expect(page.locator('.session.done', { hasText: 'Push' })).toHaveCount(1);
  await expect(resume).toHaveCount(0);
  await draft({ ...plain, date: day(1), name: 'Push', exercises: bench('8') });
  await go('/training');
  await expect(resume).toContainText('Continue workout, ');
  await page.evaluate(() => localStorage.removeItem('workoutDraft'));

  // A done session opens its workout. Only looked at, it leaves nothing behind.
  await go('/training');
  const edit = page.locator('.session.done', { hasText: 'Push' }).getByRole('link', { name: 'Edit' });
  await edit.click();
  await expect(input(page, 'Bench press', 1)).toHaveValue('8');
  await page.locator('.nav').getByRole('link', { name: 'Training' }).click();
  await expect(resume).toHaveCount(0);
  await edit.click();
  await input(page, 'Bench press', 1).fill('9');
  await page.locator('.nav').getByRole('link', { name: 'Training' }).click();
  await expect(resume).toHaveText('Continue editing');
  await resume.click();
  await expect(input(page, 'Bench press', 1)).toHaveValue('9');
  await button('Save workout').click();
  await expect(page.locator('.session.done', { hasText: 'Push' })).toContainText('720 kg');
  await expect(resume).toHaveCount(0);
});

test('one press ticks a set off and another one takes it back', async ({ page }) => {
  await on(page).go('/training?start=Push');
  const tick = (name, n) => card(page, name).getByRole('button', { name: `Set ${n} done` });
  await tick('Bench press', 1).click();
  await expect(input(page, 'Bench press', 1)).toHaveValue('6'); // heavier than the last time, so the lower end of 6-8
  await expect(tick('Bench press', 1)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.rest-timer')).toBeVisible();
  await tick('Bench press', 1).click();
  await expect(input(page, 'Bench press', 1)).toHaveValue('');
  await tick('Plank', 1).click();
  await expect(input(page, 'Plank', 0)).toHaveValue('40');
  // Nothing is known about a new exercise, so the field opens.
  await page.getByLabel('Add exercise').fill('Hip thrust');
  await page.locator('.exercise.add').getByRole('button', { name: 'Add' }).click();
  await tick('Hip thrust', 1).click();
  await expect(input(page, 'Hip thrust', 1)).toBeFocused();
});

test('without the internet the planner on the computer goes on working', async ({ page, api }) => {
  const { go } = on(page);
  await go('/');
  await page.evaluate(() => window.dispatchEvent(new Event('offline')));
  await page.getByLabel('New task for this day').fill('Written without the internet');
  await page.getByLabel('New task for this day').press('Enter');
  await expect.poll(async () => Boolean(await api.find('tasks', 'Written without the internet'))).toBe(true);
});
