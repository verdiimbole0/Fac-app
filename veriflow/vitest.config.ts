import { defineConfig } from 'vitest/config';
import path from 'node:path';
export default defineConfig({
  resolve: {
    alias: {
      '@veriflow/core': path.resolve(__dirname, 'packages/core/src/index.ts'),
      '@veriflow/reporting': path.resolve(__dirname, 'packages/reporting/src/index.ts'),
      '@veriflow/services': path.resolve(__dirname, 'packages/services/src/index.ts'),
    },
  },
  test: { include: ['packages/*/test/**/*.test.ts', 'apps/*/test/**/*.test.ts'], testTimeout: 60000, pool: 'forks' },
});
