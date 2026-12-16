import path from 'path';

import { defineConfig } from 'vitest/config';

// Specs were written for Vitest but the target still ran Jest, which cannot
// parse @nestjs/* v12 (ESM-only) from node_modules.
export default defineConfig({
  resolve: {
    alias: [
      { find: '@ovds/database', replacement: path.resolve(__dirname, './vitest-prisma-stub.ts') },
      { find: '@ovds/shared-domains-infra', replacement: path.resolve(__dirname, './src/index.ts') },
      { find: '@ovds/infra', replacement: path.resolve(__dirname, './src') },
      { find: '@ovds/shared', replacement: path.resolve(__dirname, '../../shared/src/index.ts') },
      { find: '@ovds/core', replacement: path.resolve(__dirname, '../../core/src/index.ts') },
    ],
  },
  test: {
    environment: 'node',
    globals: true,
    include: ['src/**/*.spec.ts'],
    setupFiles: ['./vitest.setup.ts'],
    // Serial: several suites stub timers/Redis and star-import the database
    // barrel; parallel workers timeout on module fetch under load.
    fileParallelism: false,
  },
});
