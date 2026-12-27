import { defineConfig } from '@playwright/test';

// The browser tests run against the packaged server, so build first: npm run build, then mvnw package in ../backend.
export default defineConfig({
  testDir: 'e2e',
  outputDir: 'node_modules/.playwright',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 5,
  timeout: 45_000,
  expect: { timeout: 6_000 },
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: {
    channel: 'chrome',
    locale: 'en-GB',
    viewport: { width: 1600, height: 900 },
    contextOptions: { reducedMotion: 'reduce' },
    actionTimeout: 6_000,
    screenshot: 'only-on-failure',
  },
});
