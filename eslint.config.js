/** Plain ESLint for the scripts, tests and tools. The TypeScript sources are held to `tsc --strict`, which covers unused names, types and unreachable code. */
import js from '@eslint/js';
const node = Object.fromEntries(['process', 'console', 'URL', 'Buffer', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'fetch', 'Response', 'performance', 'module', 'require', '__dirname'].map(k => [k, 'readonly'])), page = Object.fromEntries(['window', 'document', 'T13', 'V', 'requestAnimationFrame', 'localStorage', 'innerWidth', 'innerHeight', 'HTMLElement', 'addEventListener', 'getComputedStyle', 'navigator', 'Image'].map(k => [k, 'readonly']));
export default [
  { ignores: ['node_modules/**', 'dist/**', 'release/**', 'public/**', 'src/**/*.ts', 'tests/**/*.ts', 'tests/out/**', '*.ts'] },
  js.configs.recommended,
  { files: ['**/*.{js,mjs,cjs}'], languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: { ...node, ...page } }, rules: { 'no-empty': ['error', { allowEmptyCatch: true }], 'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', varsIgnorePattern: '^_' }] } },
  { files: ['**/*.cjs'], languageOptions: { sourceType: 'commonjs' } },
];
