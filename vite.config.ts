import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { playwright } from '@vitest/browser-playwright';
import Icons from 'unplugin-icons/vite';
import devtoolsJson from 'vite-plugin-devtools-json';
import { defineConfig } from 'vitest/config';

import {
  markedImport,
  shikiImport,
  exampleImport,
} from './src/vite-plugins.js';

export default defineConfig({
  assetsInclude: ['**/*.md'],
  plugins: [
    sveltekit({
      adapter: adapter(),
      preprocess: vitePreprocess({ script: true }),
      compilerOptions: {
        experimental: {
          async: true,
        },
      },
    }),
    devtoolsJson(),
    Icons({ compiler: 'svelte' }),
    markedImport(),
    shikiImport(),
    exampleImport(),
  ],

  server: {
    watch: {
      ignored: ['**/.direnv/**', '**/node_modules/**'],
    },
  },

  test: {
    expect: { requireAssertions: true },

    projects: [
      {
        extends: './vite.config.ts',

        test: {
          name: 'client',

          browser: {
            enabled: true,
            provider: playwright(),
            instances: [{ browser: 'chromium', headless: true }],
          },

          include: ['src/**/*.svelte.{test,spec}.{js,ts}'],
          exclude: ['src/lib/server/**'],
        },
      },

      {
        extends: './vite.config.ts',

        test: {
          name: 'server',
          environment: 'node',
          include: ['src/**/*.{test,spec}.{js,ts}'],
          exclude: ['src/**/*.svelte.{test,spec}.{js,ts}'],
          typecheck: {
            enabled: true,
            checker: './test/tsc.mjs',
            include: ['src/**/*.test-d.ts'],
          },
        },
      },
    ],
  },
});
