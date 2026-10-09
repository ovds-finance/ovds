import tseslint from 'typescript-eslint';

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
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      // Use the root config's version of no-unused-vars (with ^_ ignore patterns).
      // Setting 'warn' here without patterns would report _-prefixed variables —
      // turn it off at the app level so the root rule with patterns takes over.
      '@typescript-eslint/no-unused-vars': 'off',
      '@typescript-eslint/no-require-imports': 'warn',
    },
  },
);
