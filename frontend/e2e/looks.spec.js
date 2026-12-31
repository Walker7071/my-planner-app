import { day } from './dates.js';
import { expect, on, test } from './test.js';

const PAGES = ['/', '/tasks', '/calendar', '/study', '/focus', '/habits', '/training', '/training?view=log', '/running', '/weight', '/level', '/stats', '/stats?view=week', '/settings'];

for (const [name, viewport, theme] of [['a large screen', { width: 1920, height: 1080 }, 'dark'], ['a small laptop', { width: 1280, height: 640 }, 'light'], ['a phone', { width: 390, height: 844 }, 'dark']]) {
  test(`every page fits ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
    for (const address of PAGES) {
      await on(page).go(address);
      await expect(page.locator('h1').first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${address} is wider than the window`).toBeLessThanOrEqual(0);
    }
    expect(await page.locator('.nav').evaluate((nav) => nav.scrollHeight - nav.clientHeight), 'the menu is higher than the window').toBeLessThanOrEqual(0);
  });
}

test('on a phone the plan shows the next weight without scrolling', async ({ page, api }) => {
  await page.setViewportSize({ width: 393, height: 873 });
  const push = await api.find('workout-plans', 'Push');
  await api(`workout-plans/${push.id}`, { ...push, items: push.items.map((i) => ({ ...i, tempo: '2010', rir: '1', restMin: 3 })) }, 'PUT');
  await on(page).go('/training');
  await expect(page.locator('.next-weight button').first()).toBeVisible();
  expect(await page.locator('.plans .table-wrap').evaluateAll((all) => all.map((e) => e.scrollWidth - e.clientWidth))).toEqual([0, 0]);
});

test('on a phone the rest timer leaves room for the add button and the end of the workout', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await on(page).go('/training?start=Push');
  await page.locator('.exercise').first().locator('.set input').nth(1).fill('8');
  const rest = await page.locator('.rest-timer').boundingBox();
  expect(rest.x + rest.width).toBeLessThanOrEqual((await page.locator('.fab').boundingBox()).x);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const end = await page.locator('.editor-foot').boundingBox();
  expect(end.y + end.height).toBeLessThanOrEqual(rest.y);
});

test('a page that breaks leaves the menu and the other pages alone', async ({ page, allowed }) => {
  allowed.push(/./);
  // A subject without its classes is more than the page can bear.
  await page.route('**/api/courses', (route) => route.fulfill({ json: [{ id: 1, name: 'Broken', classes: null, grades: null }] }));
  const { go, button } = on(page);
  await go('/study');
  await expect(page.getByRole('heading', { name: 'This page has stopped working' })).toBeVisible();
  await page.locator('.nav').getByRole('link', { name: 'Weight' }).click();
  await expect(page.locator('.weight')).toBeVisible();
  await page.unroute('**/api/courses');
  await go('/study');
  await expect(page.locator('.timetable')).toBeVisible();
  await expect(button('Try again')).toHaveCount(0);
});

test('without the server the window says what to do', async ({ page, allowed }) => {
  allowed.push(/./);
  await page.route('**/api/**', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Cannot reach the program' })).toBeVisible({ timeout: 15_000 });
  await page.unroute('**/api/**');
  await on(page).button('Try again').click();
  await expect(page.locator('.sky')).toBeVisible();
});

test('the week in review compares the plan with what was done and colours the moods', async ({ page }) => {
  const { go, button } = on(page);
  await go(`/stats?view=week&day=${day(-6)}`);
  await expect(page.locator('main')).toContainText('5/5');
  await expect(page.locator('.panel', { hasText: 'Best ever' })).toContainText('Plank');
  const tones = await page.locator('.mood-week li').evaluateAll((days) => days.map((d) => d.dataset.tone ?? null));
  expect(tones).toEqual(['orange', 'yellow', 'green', 'cyan', 'red', 'orange', null]);
  await button('Next week').click();
  await expect(page.locator('main')).toContainText('1/5');
  await expect(button('Next week')).toBeDisabled();
});
