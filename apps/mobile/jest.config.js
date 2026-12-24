/**
 * Tests of the app with jest-expo and Testing Library. The shared packages
 * are TypeScript sources whose relative imports end in `.js`.
 *
 * Coverage thresholds: the native parts (WebView, secure store) are mocked
 * and the Android build is checked by the CI, not here. The thresholds sit
 * a few points under the measured coverage and below those of the web and
 * the API (vitest.config.ts); they may only go up.
 */
module.exports = {
  preset: 'jest-expo',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  // A test walks through several screens, each waiting up to 5 s.
  testTimeout: 20000,
  moduleNameMapper: { '^(\\.{1,2}/.*)\\.js$': '$1' },
  transformIgnorePatterns: [
    'node_modules/(?!(?:\\.pnpm/[^/]+/node_modules/)?(?:(?:jest-)?react-native|@react-native(?:-community)?|expo(?:nent)?|@expo(?:nent)?/.*|react-native-webview|react-native-safe-area-context|intl-messageformat|@formatjs/.*|i18next-icu))',
  ],
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.test.{ts,tsx}',
    '!src/test/**',
  ],
  coverageReporters: ['text-summary', 'text'],
  coverageThreshold: {
    global: { statements: 95, branches: 85, functions: 95, lines: 95 },
  },
}
