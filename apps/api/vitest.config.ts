import { defineConfig } from 'vitest/config';

/**
 * API test runner config.
 *
 * - `css.postcss: {}` pins an inline (empty) PostCSS config so Vitest never
 *   walks up the directory tree and trips over unrelated postcss.config files
 *   (e.g. a host workspace's Tailwind config outside this repo).
 * - Environment stays `node`; the integration suite self-skips when
 *   DATABASE_URL is absent.
 */
export default defineConfig({
  css: { postcss: {} },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
