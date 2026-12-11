import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

function deriveProxyTarget(url: string | undefined): string {
  return (url ?? 'http://127.0.0.1:3000').replace(/\/api$/, '');
}

const NESTJS_PACKAGES = [
  '@nestjs/common',
  '@nestjs/core',
  '@nestjs/platform-express',
  '@nestjs/jwt',
  '@nestjs/passport',
  '@nestjs/microservices',
  '@orpc/nest',
  '@orpc/server',
  '@orpc/standard-server-node',
  '@orpc/standard-server-fastify',
  '@orpc/openapi',
];

const NODE_BUILTINS = [
  'stream', 'crypto', 'net', 'tls', 'os', 'fs', 'path',
  'perf_hooks', 'async_hooks', 'repl', 'module', 'http', 'https',
  'util', 'buffer', 'events', 'assert', 'url', 'querystring',
  'zlib', 'worker_threads', 'child_process', 'cluster', 'dns',
  'readline', 'vm', 'v8', 'timers',
];

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiProxyTarget = deriveProxyTarget(env['VITE_API_BASE_URL']);

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
        '@ovds/ui': path.resolve(__dirname, '../../packages/ui/src'),
        '@ovds/shared': path.resolve(__dirname, '../../packages/shared/src'),
        // browser.ts excludes the NestJS-dependent CQRS module
        '@ovds/core': path.resolve(__dirname, '../../packages/core/src/browser.ts'),
        '@ovds/database': path.resolve(__dirname, '../../packages/database/src'),
        '@ovds/tax-engine': path.resolve(__dirname, '../../packages/tax-engine/src/index.ts'),
      },
      extensions: ['.ts', '.tsx', '.js', '.jsx', '.json'],
    },
    build: {
      outDir: 'dist',
      sourcemap: true,
      rollupOptions: {
        external: (id: string) => {
          if (id.startsWith('@nestjs/')) return true;
          if (NODE_BUILTINS.includes(id)) return true;
          if (id.startsWith('node:')) return true;
          if (id === '@prisma/client' || id === 'prisma' || id === '@ovds/database') return true;
          return false;
        },
        output: {
          manualChunks(id: string) {
            if (
              id.includes('node_modules/react/') ||
              id.includes('node_modules/react-dom/') ||
              id.includes('node_modules/react-router-dom/')
            )
              return 'react-vendor';
          },
        },
      },
    },
    server: {
      port: 4200,
      proxy: {
        '/api': { target: apiProxyTarget, changeOrigin: true, ws: true },
        '/socket.io': { target: apiProxyTarget, changeOrigin: true, ws: true },
      },
    },
    preview: {
      port: 4200,
      proxy: {
        '/api': { target: apiProxyTarget, changeOrigin: true, ws: true },
        '/socket.io': { target: apiProxyTarget, changeOrigin: true, ws: true },
      },
    },
    optimizeDeps: {
      exclude: [
        '@ovds/shared', '@ovds/ui', '@ovds/database', '@ovds/core',
        ...NESTJS_PACKAGES,
      ],
    },
  };
});
