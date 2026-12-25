import Fastify from 'fastify'
import type { FastifyRequest } from 'fastify'
import { describe, expect, it } from 'vitest'
import type { Profile } from '@promethee/contracts'
import { requireProfile } from './require-profile'

describe('requireProfile', () => {
  it('refuses a request without profile and serves the profile found', async () => {
    const app = Fastify()
    const profile = { id: 'a' } as Profile
    const read = requireProfile(app, async (request) =>
      request.headers['x-test'] ? profile : null,
    )
    app.get('/', async (request) => read(request))
    try {
      expect((await app.inject({ url: '/' })).statusCode).toBe(401)
      expect(
        (await app.inject({ url: '/', headers: { 'x-test': '1' } })).json(),
      ).toEqual({ id: 'a' })
      // A request the hook never saw has no profile to read.
      expect(() => read({} as FastifyRequest)).toThrow(
        'The profile hook did not run',
      )
    } finally {
      await app.close()
    }
  })
})
