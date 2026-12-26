// ESLint rules that find code which can never run or never matters.
// Kept apart from the project's own config so everyday `npm run lint` stays as it is.
// Run from the project root:
//   npx eslint --config .claude/skills/dead-code/scripts/reachability.config.js src
import tseslint from 'typescript-eslint';

export default [
  {
    files: ['src/**/*.ts'],
    languageOptions: {parser: tseslint.parser, parserOptions: {projectService: true}},
    linterOptions: {reportUnusedDisableDirectives: 'off'},
    plugins: {'@typescript-eslint': tseslint.plugin},
    rules: {
      'no-unreachable': 'warn',
      'no-unreachable-loop': 'warn',
      'no-constant-condition': 'warn',
      'no-constant-binary-expression': 'warn',
      'no-useless-assignment': 'warn',
      'no-dupe-else-if': 'warn',
      'no-useless-return': 'warn',
      '@typescript-eslint/no-unnecessary-condition': ['warn', {allowConstantLoopConditions: true}],
    },
  },
];
