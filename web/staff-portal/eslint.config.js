import js from '@eslint/js'
import globals from 'globals'
import svelte from 'eslint-plugin-svelte'
import ts from 'typescript-eslint'
import svelteParser from 'svelte-eslint-parser'
const svelteCompilerOptions = {
  compilerOptions: { runes: true },
}

export default ts.config(
  {
    ignores: [
      'dist',
      'build',
      '.dist-prod-check',
      'node_modules',
      '.svelte-kit',
      'test-results',
      'playwright-report',
    ],
  },
  {
    extends: [js.configs.recommended, ...ts.configs.recommended],
    files: ['**/*.{ts,js,mjs}'],
    ignores: ['**/*.svelte.ts'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
  },
  ...svelte.configs.recommended,
  {
    files: ['**/*.svelte', '**/*.svelte.ts'],
    languageOptions: {
      parser: svelteParser,
      parserOptions: {
        parser: ts.parser,
        extraFileExtensions: ['.svelte'],
        svelteConfig: svelteCompilerOptions,
      },
    },
  },
)