import { day } from './dates.js';
import { expect, on, test } from './test.js';

const LEVEL_UP = { 'level.quiet': '', 'level.seen': '4', 'level.badges': 'far1' };
const dialog = (page) => page.locator('dialog .level-up');

test('the level grows with what is done, and badges show the way to them', async ({ page }) => {
  const { go } = on(page);
  await go('/');
  await expect(page.locator('.day-rings').getByRole('link', { name: 'Level 6' })).toHaveText('Level 6');
  await page.getByRole('button', { name: 'Stretching' }).click();
  await page.locator('.day-rings').getByRole('link', { name: 'Level 6 +10' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Level');
  await expect(page.locator('.you')).toContainText('Warming Up');
  await expect(page.locator('.you-today')).toHaveText(/\+10 XP.*Stretching/);
  await expect(page.locator('.road .current')).toHaveText('Warming UpLevel 5');
  await expect(page.locator('.road .medal:not(.off)')).toHaveCount(2);
  await expect(page.locator('.life li')).toHaveText([/Gym600 XP4/, /Running872 XP4/, /Tasks0 XP1/, /Habits200 XP2/, /Focus20 XP1/, /Weight150 XP2/]);
  await expect(page.locator('.badges-panel')).toContainText('9 of 40');
  await expect(page.locator('.badge.off').filter({ hasText: 'Out of Town' })).toContainText('87.2 / 100 km');
  await expect(page.locator('.badge.off').filter({ hasText: 'Fast Feet' })).toContainText('27:30 / 25:00');
});

test('the first visit only takes note of what is there', async ({ page, api }) => {
  await api('settings', { 'level.quiet': '', 'level.seen': '', 'level.badges': '' }, 'PUT');
  await on(page).go('/');
  await expect.poll(async () => (await api('settings'))['level.seen']).toBe('6');
  await page.waitForTimeout(1500); // longer than a celebration waits
  await expect(dialog(page)).toHaveCount(0);
});

test('a new level and new badges are celebrated once, also in a low window', async ({ page, api }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await api('settings', LEVEL_UP, 'PUT');
  const { go, button } = on(page);
  await go('/');
  await expect(dialog(page)).toContainText('Level 6');
  await expect(dialog(page)).toContainText('New rank: Warming Up');
  await expect(dialog(page).getByRole('listitem')).toHaveCount(4);
  await expect(dialog(page)).toContainText('and 4 more');
  await button('Nice').click();
  await expect.poll(async () => (await api('settings'))['level.seen']).toBe('6');
  await go('/tasks');
  await page.waitForTimeout(1500);
  await expect(dialog(page)).toHaveCount(0);
});

test('a badge comes after the window in which it was earned', async ({ page, api }) => {
  await api('settings', { 'level.quiet': '' }, 'PUT');
  await on(page).go('/running');
  await on(page).button('Activity').click();
  await page.getByLabel('Distance (km)').fill('13');
  await page.getByLabel('Time', { exact: true }).fill('1:15:00');
  await page.waitForTimeout(1500);
  await expect(dialog(page)).toHaveCount(0);
  await page.locator('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(dialog(page)).toContainText('A new badge');
  await expect(dialog(page).getByRole('listitem')).toHaveText(['Out of TownRun 100 km in all']);
  await page.getByRole('link', { name: 'See them all' }).click();
  await expect(page.locator('.badge:not(.off)').first()).toContainText('Out of Town');
  await expect(page.locator('dialog')).toHaveCount(0);
  // Deleted and written down again, it is no news.
  const run = (await api('activities')).find((a) => a.distanceM === 13_000);
  await api(`activities/${run.id}`, undefined, 'DELETE');
  await on(page).go('/level');
  await expect(page.locator('.badges-panel')).toContainText('9 of 40');
  await api('activities', { type: 'RUN', startTime: `${day(3)}T08:00:00`, distanceM: 13_000, durationS: 4500 });
  await on(page).go('/level');
  await expect(page.locator('.badges-panel')).toContainText('10 of 40');
  await page.waitForTimeout(1500);
  await expect(page.locator('dialog')).toHaveCount(0);
});

test('celebrations can be turned off', async ({ page, api }) => {
  await api('settings', { 'level.quiet': '' }, 'PUT');
  const { go, button } = on(page);
  await go('/level');
  await button('How points work').click();
  await expect(page.locator('.rules')).toContainText('A gym workout100 XP');
  await page.getByLabel('Celebrate new levels and badges').click();
  await expect.poll(async () => (await api('settings'))['level.quiet']).toBe('yes');
  await api('settings', { ...LEVEL_UP, 'level.quiet': 'yes' }, 'PUT');
  await go('/');
  await expect.poll(async () => (await api('settings'))['level.seen']).toBe('6');
  await expect(dialog(page)).toHaveCount(0);
});
