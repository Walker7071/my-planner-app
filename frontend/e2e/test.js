import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test as base, expect } from '@playwright/test';
import { NOW } from './dates.js';
import { PHONE } from './network.js';
import { client, fill } from './sample.js';

const JAR = fileURLToPath(new URL('../../backend/target/my-planner.jar', import.meta.url));
const JAVA = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin', 'java') : 'java';

const freePort = () => new Promise((resolve) => {
  const probe = createServer().listen(0, '127.0.0.1', () => { const { port } = probe.address(); probe.close(() => resolve(port)); });
});

export const test = base.extend({
  /** A server of its own for every worker, with its data in a new folder, so nothing touches the planner of the user. */
  server: [async ({}, use) => { // eslint-disable-line no-empty-pattern
    const port = await freePort();
    const data = fs.mkdtempSync(path.join(os.tmpdir(), 'my-planner-e2e-'));
    // The phone of the user is let in from the start, and the Tailscale of this computer is left alone.
    fs.writeFileSync(path.join(data, 'phone.properties'), `host=${PHONE.host}\nlogin=${PHONE.login}\n`);
    const program = spawn(JAVA, ['-Xmx256m', '-jar', JAR], { env: { ...process.env, PLANNER_PORT: String(port), PLANNER_DATA_DIR: data, PLANNER_TAILSCALE: 'none' }, stdio: ['ignore', 'pipe', 'pipe'] });
    const log = [];
    const over = new Promise((resolve) => { program.once('exit', resolve); });
    for (const out of [program.stdout, program.stderr]) out.on('data', (text) => log.push(text));
    const url = `http://127.0.0.1:${port}`;
    const api = client(url);
    for (let i = 0; !await api('run').catch(() => null); i++) {
      if (i > 240 || program.exitCode !== null) throw new Error(`The server did not start:\n${log.join('').slice(-3000)}`);
      await new Promise((resolve) => { setTimeout(resolve, 250); });
    }
    await use({ url, api, data });
    // Turned off as the user does it, so a program that hangs on its way out fails the tests.
    await fetch(`${url}/api/shutdown`, { method: 'POST' });
    const ended = await Promise.race([over.then(() => true), new Promise((resolve) => { setTimeout(resolve, 15_000, false); })]);
    if (!ended) program.kill();
    await over;
    expect(ended, `the server turns itself off:\n${log.join('').slice(-3000)}`).toBe(true);
    fs.rmSync(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }, { scope: 'worker', timeout: 90_000 }],

  baseURL: ({ server }, use) => use(server.url),

  /** Requests past the page, on fresh sample data. */
  api: [async ({ server }, use) => {
    await fill(server.api);
    await use(server.api);
  }, { auto: true }],

  /** What the page complained about. A test fails on it, unless it was expected: allowed.push(/400/). */
  allowed: async ({}, use) => use([]), // eslint-disable-line no-empty-pattern

  page: async ({ page, allowed }, use) => {
    const problems = [];
    const note = (text) => { if (!allowed.some((pattern) => pattern.test(text))) problems.push(text); };
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) note(m.text()); });
    page.on('pageerror', (e) => note(e.message));
    await page.clock.install({ time: NOW });
    await page.addInitScript(() => { localStorage.setItem('calendarView', localStorage.getItem('calendarView') ?? 'week'); });
    await use(page);
    expect(problems, 'errors in the console').toEqual([]);
  },
});

export { expect };

/** The things a test does over and over. */
export const on = (page) => ({
  /** Opens a page and waits until its data is there. */
  go: (address) => page.goto(address, { waitUntil: 'networkidle' }),
  chip: (name) => page.locator('.hour-grid').getByRole('button', { name }).first(),
  dialog: page.locator('dialog'),
  toast: page.locator('.toast'),
  button: (name) => page.getByRole('button', { name, exact: typeof name === 'string' }).first(),
  undo: () => page.locator('.toast').getByRole('button', { name: 'Undo' }).click(),
});
