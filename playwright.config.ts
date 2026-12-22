import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  use: {
    baseURL: 'http://localhost:4173',
  },
  webServer: {
    // Run against the production build: the dev server re-optimizes
    // dependencies on the first dynamic import and reloads the page, which
    // wipes the explorer state mid-test on a cold cache (e.g. CI).
    command:
      'pnpm exec vite build && pnpm exec vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
