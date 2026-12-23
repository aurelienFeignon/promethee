import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['**/*.test.{ts,tsx}'],
    exclude: ['**/node_modules/**', '**/dist/**'],
    coverage: {
      provider: 'v8',
      include: ['apps/*/src/**/*.{ts,tsx}', 'packages/*/src/**/*.ts'],
      // Test helpers are not product code. Process entry points only wire
      // the tested modules together.
      exclude: [
        '**/*.test.*',
        'apps/*/src/test/**',
        'apps/api/src/server.ts',
        'apps/web/src/main.tsx',
      ],
      reporter: ['text-summary', 'text'],
      thresholds: { statements: 95, branches: 95, functions: 95, lines: 95 },
    },
  },
})
