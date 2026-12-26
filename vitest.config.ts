import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['**/*.test.{ts,tsx}'],
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '.pnpm-store/**',
      '.claude/**',
      // The app runs its own tests with jest-expo.
      'apps/mobile/**',
    ],
    globalSetup: ['./vitest.global-setup.ts'],
    setupFiles: ['./vitest.setup.ts'],
    coverage: {
      provider: 'v8',
      include: [
        'apps/*/src/**/*.{ts,tsx}',
        'packages/*/src/**/*.ts',
        'scripts/**/*.ts',
      ],
      // Test helpers are not product code. Process entry points only wire
      // the tested modules together.
      exclude: [
        '**/*.test.*',
        'apps/*/src/test/**',
        'scripts/**/test/**',
        'apps/api/src/server.ts',
        'apps/web/src/main.tsx',
        'scripts/check-tool-releases.ts',
        'scripts/fetch-openscad.ts',
        // Worker entry points (T7): their threads escape the coverage, the
        // tests run them for real (mesh-check, openscad-render, e2e).
        'apps/api/src/modules/artifacts/mesh-worker.ts',
        'apps/web/src/**/*.worker.ts',
        // Covered by jest-expo with its own thresholds (apps/mobile).
        'apps/mobile/**',
      ],
      reporter: ['text-summary', 'text'],
      thresholds: {
        statements: 99.5,
        branches: 97,
        functions: 99.5,
        lines: 99.5,
      },
    },
  },
})
