import { vi } from 'vitest'

// Each password hash costs about a third of a second at the production
// cost, and an integration test signs in a dozen times: under load, that
// alone ran past the 5 s of a test. The unit tests hash at a lighter cost;
// `password.test.ts` checks the production one.
vi.mock('./apps/api/src/modules/auth/password', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('./apps/api/src/modules/auth/password')
    >()
  return {
    ...actual,
    ...actual.passwordHashing({ N: 2 ** 10, r: 8, p: 1 }),
  }
})
