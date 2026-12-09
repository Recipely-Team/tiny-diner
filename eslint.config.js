// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

/**
 * Lint (docs/architecture.md): typescript-eslint's type-checked rules plus the few the Recipely app
 * also holds — no floating promises, no `any`, booleans read as questions are left to review.
 * Layer boundaries are checked by scripts/check-structure.mjs.
 */
export default tseslint.config(
  { ignores: ['dist/**', 'worker/**', 'node_modules/**', 'scripts/**', 'tests/e2e/**', 'eslint.config.js', 'vite.config.ts'] },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      eqeqeq: 'error',
      'no-console': 'error',
    },
  },
);
