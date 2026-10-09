const ts = require('typescript-eslint');
const reactHooks = require('eslint-plugin-react-hooks');
const importPlugin = require('eslint-plugin-import');
const globals = require('globals');

module.exports = [
  {
    ignores: [
      '**/*.js',
      '**/*.jsx',
      '**/dist/**',
      '**/coverage/**',
      '**/node_modules/**',
      '**/prisma-zod/**',
    ],
  },
  ...ts.configs.recommended,
  // Override the recommended preset's no-unused-vars immediately after spreading it,
  // so our version (with ignore patterns) is the only one active for all TS files.
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      '@typescript-eslint/no-unused-vars': 'off',
    },
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.node,
      },
      parser: ts.parser,
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
    },
    plugins: {
      'react-hooks': reactHooks,
      '@typescript-eslint': ts.plugin,
      'import': importPlugin,
    },
    rules: {
      // ── TypeScript ─────────────────────────────────────────────────────────
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', {
        argsIgnorePattern: '^_',
        varsIgnorePattern: '^_',
        caughtErrorsIgnorePattern: '^_',
        destructuredArrayIgnorePattern: '^_',
        ignoreRestSiblings: true,
      }],
      '@typescript-eslint/no-empty-function': 'error',
      '@typescript-eslint/ban-ts-comment': 'error',

      // ── React hooks ────────────────────────────────────────────────────────
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',

      // ── Imports ────────────────────────────────────────────────────────────
      // Catch imports of packages that exist in node_modules but are not listed
      // in the closest package.json (helps spot missing deps before runtime).
      'import/no-extraneous-dependencies': ['error', { devDependencies: ['**/*.spec.*', '**/*.e2e-spec.*', '**/*.test.*', '**/vite.config.*', '**/vitest.config.*', '**/*.config.*', '**/*.setup.*', '**/test-global.*'] }],
      // Flag circular imports — these cause hard-to-debug initialisation issues
      // in module graphs and are a common source of undefined-at-runtime bugs.
      'import/no-cycle': ['warn', { maxDepth: 4, ignoreExternal: true }],
      // Prevent duplicate import statements for the same module.
      'import/no-duplicates': 'error',

      // ── General quality ────────────────────────────────────────────────────
      // Disallow stray console.* calls in production source — use a logger.
      // Test files and scripts are excluded via the ignores block above.
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },

  // ── Relax rules for backend NestJS code ────────────────────────────────────
  // NestJS relies heavily on `any` for decorator metadata and request objects.
  {
    files: ['apps/backend/**/*.ts', 'apps/ovds-sync/**/*.ts'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'warn',
      // Fire-and-forget .catch(() => {}) patterns are common in NestJS services
      // for non-critical operations like audit logging. Treat as warning, not error.
      '@typescript-eslint/no-empty-function': 'warn',
      // Suppress warnings for intentionally unused _-prefixed variables.
      // Re-declare the full rule here so the ignore patterns take effect in
      // the backend file set (the recommended preset's 'warn' would otherwise win).
      '@typescript-eslint/no-unused-vars': ['error', {
        argsIgnorePattern: '^_',
        varsIgnorePattern: '^_',
        caughtErrorsIgnorePattern: '^_',
        destructuredArrayIgnorePattern: '^_',
        ignoreRestSiblings: true,
      }],
    },
  },

  // ── Relax rules for test / config files ────────────────────────────────────
  {
    files: ['**/*.spec.ts', '**/*.spec.tsx', '**/*.test.ts', '**/*.test.tsx', '**/vitest.config.*', '**/jest.config.*', '**/*.setup.ts', '**/*.setup.tsx'],
    rules: {
      'no-console': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-empty-function': 'off',
    },
  },
];
