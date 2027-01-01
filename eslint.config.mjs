import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // three.js must stay inside components/city so the gate and /resume never bundle it.
    ignores: ['components/city/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [{ group: ['three', 'three/*', '@react-three/*'], message: 'Import three.js only from components/city/ (keeps it out of the gate and /resume).' }] }],
    },
  },
  globalIgnores(['.next/**', 'out/**', 'node_modules/**', 'next-env.d.ts', 'Plans/**', 'test-results/**', 'playwright-report/**', 'screenshots/**']),
]);
