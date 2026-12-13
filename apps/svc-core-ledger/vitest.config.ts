import path from 'path';

import { defineConfig } from 'vitest/config';

// Mirrors apps/backend/vitest.config.ts: @swc/core transform preserves
// emitDecoratorMetadata, which NestJS DI needs to resolve constructor
// parameter types in tests. The root esbuild-based config strips it and
// every injected dependency arrives as undefined (proven by app.smoke.spec).
export default defineConfig({
  root: path.resolve(__dirname),
  pool: 'threads',
  poolOptions: {
    threads: {
      singleThread: true,
      maxThreads: 4,
      minThreads: 1,
    },
  },
  test: {
    name: 'svc-core-ledger:unit',
    environment: 'node',
    globals: true,
    testTimeout: 30_000,
    include: ['src/**/*.spec.ts'],
    deps: {
      inline: ['supertest'],
    },
    transform: {
      '^.+\\.(t|j)sx?$': [
        '@swc/core',
        {
          jsc: {
            parser: {
              syntax: 'typescript',
              tsx: false,
              decorators: true,
            },
            transform: {
              decoratorMetadata: true,
              legacyDecorator: true,
            },
            target: 'es2021',
          },
          module: {
            type: 'commonjs',
          },
        },
      ],
    },
  },
});
