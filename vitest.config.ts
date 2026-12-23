import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['**/*.test.{ts,tsx}'],
    exclude: ['**/node_modules/**', '**/dist/**'],
    coverage: {
      provider: 'v8',
      include: ['apps/*/src/**/*.{ts,tsx}', 'packages/*/src/**/*.ts'],
      // Process entry points only wire the tested modules together.
      exclude: [
        '**/*.test.*',
        'apps/api/src/server.ts',
        'apps/web/src/main.tsx',
      ],
      reporter: ['text-summary', 'text'],
    },
  },
})
