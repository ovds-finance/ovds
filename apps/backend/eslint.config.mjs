import tseslint from 'typescript-eslint';
import importPlugin from 'eslint-plugin-import';

export default tseslint.config(
  { ignores: ['dist', 'node_modules'] },
  {
    extends: [tseslint.configs.recommended],
    files: ['**/*.ts'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: {
        node: true,
      },
    },
    plugins: {
      import: importPlugin,
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      // Defer to the root config's no-unused-vars rule (which has ^_ ignore patterns)
      // rather than issuing warnings that would flag _-prefixed intentionally-unused vars.
      '@typescript-eslint/no-unused-vars': 'off',
      '@typescript-eslint/no-require-imports': 'warn',
      'import/no-restricted-paths': [
        'error',
        {
          zones: [
            {
              target: './apps/backend/**/*',
              from: ['./packages/ui/**/*', './apps/frontend/**/*', './apps/portal/**/*'],
              message: 'Backend must not import UI components. Keep backend logic package-framework-agnostic.',
            },
          ],
        },
      ],
      'import/order': [
        'warn',
        {
          groups: ['builtin', 'external', 'internal', 'parent', 'sibling', 'index'],
          'newlines-between': 'always',
          alphabetize: { order: 'asc', caseInsensitive: true },
        },
      ],
    },
  },
);
