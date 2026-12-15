import { defineConfig } from 'vitest/config';

/**
 * Design-system test runner config.
 *
 * - `css.postcss: {}` prevents Vitest from loading unrelated postcss.config
 *   files found above this repo.
 * - Default environment is `node`; the DOM-heavy suites opt into `jsdom`
 *   with a per-file `// @vitest-environment jsdom` pragma.
 */
export default defineConfig({
  css: { postcss: {} },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    setupFiles: ['tests/setup.ts'],
  },
});
