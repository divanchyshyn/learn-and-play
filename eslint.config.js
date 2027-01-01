import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/', 'dist-demo/', 'node_modules/', '.wrangler/', 'test-results/', 'playwright-report/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  { languageOptions: { globals: globals.browser } },
  { files: ['*.ts', '*.js', 'demo/**', 'e2e/**'], languageOptions: { globals: globals.node } },
  {
    // In three.js a camera, a light and a scene are changed in place, frame by frame.
    files: ['src/three/**', 'src/**/*Scene.tsx'],
    rules: { 'react-hooks/immutability': 'off' },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-properties': ['error', {
        object: 'Math', property: 'random', message: 'Use createRng from src/maths with a seed, so that a level can be repeated.',
      }],
    },
  },
);
