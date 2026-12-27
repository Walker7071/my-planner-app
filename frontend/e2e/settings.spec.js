import fs from 'node:fs';
import path from 'node:path';
import { day } from './dates.js';
import { task } from './sample.js';
import { expect, on, test } from './test.js';

const panel = (page, title) => page.locator('.panel').filter({ has: page.getByRole('heading', { name: title, exact: true }) });

test('the server is told what to remind of, and follows the settings', async ({ page, api }) => {
  const sent = [];
  page.on('request', (r) => { if (r.url().endsWith('/api/reminders')) sent.push(r.postDataJSON()); });
  const { go } = on(page);
  await go('/settings');
  const last = (title) => (sent.at(-1) ?? []).filter((r) => r.title === title && r.until.startsWith(day(3)));
  await expect.poll(() => last('Databases')).toEqual([{ at: `${day(3)}T09:30:00`, until: `${day(3)}T10:00:00`, title: 'Databases', text: 'At 10:00, Lab, 204', path: `/?day=${day(3)}` }]);
  await expect.poll(() => last('Hand in the report')).toMatchObject([{ at: `${day(3)}T12:15:00` }]);
  await panel(page, 'Reminders').getByLabel('Classes').selectOption('90');
  await expect.poll(() => last('Databases')).toMatchObject([{ at: `${day(3)}T08:30:00` }]);
  await panel(page, 'Reminders').getByLabel('Tasks with an hour').selectOption('off');
  await expect.poll(() => last('Hand in the report')).toEqual([]);
  expect(await api('settings')).toMatchObject({ remindClasses: '90', remindTasks: 'off', weightGoal: '78' });
});

test('copies go to a second folder', async ({ page, server, api, allowed }) => {
  const { go, button, toast } = on(page);
  const second = path.join(server.data, 'second');
  const backups = panel(page, 'Backups');
  await go('/settings');
  allowed.push(/400/); // the browser logs the refusal
  await page.getByLabel('Second folder').fill(path.join(server.data, 'no', 'such', 'folder'));
  await backups.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(toast).toContainText('cannot be used');
  await page.getByLabel('Second folder').fill(second);
  await backups.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(toast).toContainText('Backups go to this folder');
  expect(fs.readdirSync(second)).toHaveLength(1);
  await button('Back up now').click();
  await expect(toast).toContainText('Backup made');
  await api('backups', { folder: '' }, 'PUT');
});

test('a copy is restored, and what was there before can be brought back', async ({ page, api, allowed }) => {
  allowed.push(/Failed to load resource/); // the server is away for a moment
  const { go, button, dialog } = on(page);
  await api('backups', undefined, 'POST');
  await api('tasks', task('Made after the copy', `${day(3)}T15:00:00`));
  await go('/settings');
  await button('Restore…').click();
  await dialog.locator('.line', { hasText: 'Daily copy' }).first().getByRole('button').click();
  await expect(dialog).toContainText('What you have now is saved first');
  await dialog.getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Restoring…' })).toBeVisible();
  await expect(page.locator('.sky')).toBeVisible({ timeout: 40_000 });
  expect(await api.find('tasks', 'Made after the copy')).toBeUndefined();
  expect(await api.find('tasks', 'Buy groceries')).toBeTruthy();
  await go('/settings');
  await button('Restore…').click();
  await dialog.locator('.line', { hasText: 'Saved before a restore' }).first().getByRole('button').click();
  await dialog.getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(page.locator('.sky')).toBeVisible({ timeout: 40_000 });
  expect(await api.find('tasks', 'Made after the copy')).toBeTruthy();
});

test('a file that is no backup changes nothing', async ({ page, api, allowed }) => {
  allowed.push(/400/);
  const { go, button, dialog, toast } = on(page);
  const { run } = await api('run');
  await go('/settings');
  await button('Restore…').click();
  await dialog.locator('input[type=file]').setInputFiles({ name: 'holiday.zip', mimeType: 'application/zip', buffer: Buffer.from('not a zip at all') });
  await expect(dialog).toContainText('the file holiday.zip');
  await dialog.getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(toast).toContainText('This file is not a backup of My Planner.');
  expect((await api('run')).run).toBe(run);
  expect(await api.find('tasks', 'Buy groceries')).toBeTruthy();
});

test('the phone is let in with a code to scan', async ({ page }) => {
  let status = { on: false, ready: true, address: null, lastSeen: null, problem: null };
  await page.route('**/api/phone', (route) => {
    if (route.request().method() === 'PUT') {
      const { on: wanted } = route.request().postDataJSON();
      status = { ...status, on: wanted, ready: !wanted, address: wanted ? 'https://planner.example.ts.net' : null };
    }
    return route.fulfill({ json: status });
  });
  await on(page).go('/settings');
  const phone = panel(page, 'Phone');
  await phone.getByRole('switch').click();
  await expect(phone).toContainText('Preparing a safe address');
  status.ready = true;
  await expect(phone.getByRole('img', { name: 'QR code of https://planner.example.ts.net' })).toBeVisible();
  await phone.getByRole('switch').click();
  await expect(phone.getByRole('img')).toHaveCount(0);
  status.problem = 'noHttps';
  await page.reload();
  await expect(phone).toContainText('Enable HTTPS');
});
