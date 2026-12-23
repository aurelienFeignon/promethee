import type { FastifyInstance, FastifyRequest } from 'fastify'
import type { Profile } from '@promethee/contracts'

/**
 * Rejects requests without a valid session for every route of the plugin,
 * and returns the accessor for the profile resolved by that hook.
 */
export function requireProfile(
  app: FastifyInstance,
  getProfile: (request: FastifyRequest) => Promise<Profile | null>,
) {
  const profiles = new WeakMap<FastifyRequest, Profile>()
  app.addHook('onRequest', async (request, reply) => {
    const profile = await getProfile(request)
    if (!profile)
      return reply.status(401).send({ error: { code: 'UNAUTHENTICATED' } })
    profiles.set(request, profile)
  })
  return (request: FastifyRequest) => {
    const profile = profiles.get(request)
    if (!profile) throw new Error('The profile hook did not run')
    return profile
  }
}
