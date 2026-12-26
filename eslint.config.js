import {readdirSync} from 'node:fs';
import js from '@eslint/js';
import {defineConfig, globalIgnores} from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const features = readdirSync(new URL('./src/features/', import.meta.url), {withFileTypes: true})
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .join('|');

const NO_APP = {regex: '^(\\.\\./)+app(/|$)', message: 'Зборка (src/app) сама імпартуе фічы і агульнае, а не наадварот.'};
const NO_FEATURES = {regex: '^(\\.\\./)+features(/|$)', message: 'Агульнае (src/shared) не імпартуе з features.'};
const ONLY_INDEX = {regex: `^(\\.\\./)+(features/)?(${features})/.+`, message: 'Чужую фічу імпартуем толькі праз яе index.ts.'};

export default defineConfig([
  globalIgnores(['dist', '.claude', '.qodo']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {files: ['src/**/*.{ts,js}'], languageOptions: {globals: globals.browser}},
  {files: ['**/*.mjs', '*.config.js'], languageOptions: {globals: globals.node}},
  // Межы паміж фічамі. Тэстам можна зазіраць усярэдзіну чужой фічы.
  {files: ['src/app/**/*.ts'], ignores: ['**/*.test.ts'], rules: {'no-restricted-imports': ['error', {patterns: [ONLY_INDEX]}]}},
  {files: ['src/features/**/*.ts'], ignores: ['**/*.test.ts'], rules: {'no-restricted-imports': ['error', {patterns: [NO_APP, ONLY_INDEX]}]}},
  {files: ['src/shared/**/*.ts'], rules: {'no-restricted-imports': ['error', {patterns: [NO_APP, NO_FEATURES]}]}},
]);
