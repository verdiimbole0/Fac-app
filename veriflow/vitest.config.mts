import { defineConfig } from 'vitest/config';
import path from 'node:path';
export default defineConfig({
  resolve: {
    alias: {
      '@veriflow/core': path.resolve(import.meta.dirname, 'packages/core/src/index.ts'),
      '@veriflow/reporting': path.resolve(import.meta.dirname, 'packages/reporting/src/index.ts'),
      '@veriflow/services': path.resolve(import.meta.dirname, 'packages/services/src/index.ts'),
    },
  },
  test: { include: ['packages/*/test/**/*.test.ts', 'apps/*/test/**/*.test.ts'], testTimeout: 60000, pool: 'forks' },
});
