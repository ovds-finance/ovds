import path from 'path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@common': path.resolve(__dirname, 'src/common'),
      '@ovds/shared': path.resolve(__dirname, '../../packages/shared/src/index.ts'),
      '@ovds/design-system': path.resolve(__dirname, '../../packages/design-system/src/index.ts'),
      '@ovds/database': path.resolve(__dirname, '../../packages/database/src/index.ts'),
    },
  },
  test: {
    name: 'backend:unit',
    environment: 'node',
    globals: true,
    testTimeout: 30_000,
    setupFiles: [
      path.resolve(__dirname, './vitest.setup.ts'),
      path.resolve(__dirname, './test/jest-compat.setup.ts'),
    ],
    include: ['src/common/otp.service.spec.ts'],
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: true,
      },
    },
    deps: {
      inline: ['supertest'],
    },
  },
});