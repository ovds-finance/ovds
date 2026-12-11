import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function deriveProxyTarget(url: string | undefined): string {
  return (url ?? 'http://127.0.0.1:3000').replace(/\/api$/, '');
}

const workspaceAliases: Record<string, string> = {
  '@': path.resolve(__dirname, './src'),
  '@ovds/shared': path.resolve(__dirname, '../../packages/shared/src'),
  // browser.ts excludes NestJS filters/pipes that import @nestjs/common
  '@ovds/contracts': path.resolve(__dirname, '../../packages/contracts/src/browser.ts'),
  '@ovds/contracts/router': path.resolve(__dirname, '../../packages/contracts/src/router/index.ts'),
  '@ovds/contracts/schemas': path.resolve(__dirname, '../../packages/contracts/src/schemas/index.ts'),
  '@ovds/database': path.resolve(__dirname, '../../packages/database/src'),
  '@ovds/ledger': path.resolve(__dirname, '../../packages/ledger/src'),
  '@ovds/banking': path.resolve(__dirname, '../../packages/banking/src'),
  // browser.ts excludes the NestJS-dependent CQRS module
  '@ovds/core': path.resolve(__dirname, '../../packages/core/src/browser.ts'),
  '@ovds/design-system': path.resolve(__dirname, '../../packages/design-system/src'),
  '@ovds/ui': path.resolve(__dirname, '../../packages/ui/src'),
  '@ovds/tax-engine': path.resolve(__dirname, '../../packages/tax-engine/src/index.ts'),
};

const NODE_BUILTINS = [
  'stream', 'crypto', 'net', 'tls', 'os', 'fs', 'path',
  'perf_hooks', 'async_hooks', 'repl', 'module', 'http', 'https', 'util',
  'buffer', 'events', 'assert', 'url', 'querystring', 'zlib', 'worker_threads',
  'child_process', 'cluster', 'dns', 'readline', 'vm', 'v8', 'timers',
];

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiProxyTarget = deriveProxyTarget(env['VITE_API_BASE_URL']);

  return {
    plugins: [react()],
    resolve: {
      extensions: ['.ts', '.tsx', '.js', '.jsx', '.json'],
      alias: workspaceAliases,
    },
    server: {
      port: 4201,
      host: '0.0.0.0',
      strictPort: true,
      proxy: {
        '/api': { target: apiProxyTarget, changeOrigin: true, ws: true },
        '/socket.io': { target: apiProxyTarget, changeOrigin: true, ws: true },
      },
    },
    preview: {
      port: 4201,
      proxy: {
        '/api': { target: apiProxyTarget, changeOrigin: true, ws: true },
        '/socket.io': { target: apiProxyTarget, changeOrigin: true, ws: true },
      },
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      target: 'es2020',
      minify: 'esbuild',
      reportCompressedSize: false,
      sourcemap: true,
      rollupOptions: {
        external: (id: string) => {
          // Externalize all @nestjs/* packages and their internal sub-paths
          if (id.startsWith('@nestjs/')) return true;
          // Node built-ins
          if (NODE_BUILTINS.includes(id) || id.startsWith('node:')) return true;
          // DB / Prisma
          if (id === '@prisma/client' || id === 'prisma' || id === '@ovds/database') return true;
          return false;
        },
        output: {
          chunkFileNames: 'assets/[name]-[hash].js',
          entryFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash][extname]',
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
    define: {
      'process.env': JSON.stringify({}),
      global: 'globalThis',
    },
    optimizeDeps: {
      exclude: [
        '@ovds/shared', '@ovds/ui', '@ovds/database', '@ovds/core', '@ovds/tax-engine',
        '@nestjs/common', '@nestjs/core', '@nestjs/platform-express',
        '@nestjs/jwt', '@nestjs/passport', '@nestjs/microservices',
        '@orpc/nest', '@orpc/server', '@orpc/standard-server-node',
        '@orpc/standard-server-fastify', '@orpc/openapi',
      ],
    },
  };
});
