import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.ts'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: {
        ...globals.browser,
      },
    },
  },
  {
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/app/*', '@/engine/*', '@/entities/*', '@/systems/*', '@/platform/*', '@/ui/*'],
              message: 'src/core/ must remain pure domain logic and cannot import outer layers.',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        'window',
        'document',
        'localStorage',
        'sessionStorage',
        'navigator',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'performance',
        'Image',
        'Audio',
        'HTMLCanvasElement',
        'CanvasRenderingContext2D',
      ],
    },
  },
);
