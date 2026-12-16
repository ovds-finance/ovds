import path from 'path';

import { defineConfig } from 'vitest/config';

// Jest cannot parse @nestjs/* v12 (ESM-only) from node_modules; Vitest
// handles ESM deps natively (same pattern as apps/backend/vitest.config.ts).
export default defineConfig({
  resolve: {
    alias: {
      '@ovds/database': path.resolve(__dirname, './vitest-prisma-stub.ts'),
      '@ovds/shared': path.resolve(__dirname, '../../shared/src/index.ts'),
      '@ovds/core': path.resolve(__dirname, '../../core/src/index.ts'),
      '@ovds/shared-domains-infra': path.resolve(__dirname, '../infra/src/index.ts'),
    },
  },
  test: {
    environment: 'node',
    globals: true,
    include: ['src/**/*.spec.ts'],
    setupFiles: ['./vitest.setup.ts'],
  },
});
