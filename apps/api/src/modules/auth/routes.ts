import { createHash, randomBytes } from 'node:crypto'
import { z } from 'zod'
import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import {
  errorSchema,
  loginSchema,
  maxProfilePhotoBytes,
  profilePhotoSchema,
  profileSchema,
  profilesSchema,
} from '@promethee/contracts'
import type { Profile } from '@promethee/contracts'
import type {
  AuthRepository,
  CurriculumRepository,
  InventoryRepository,
  MaterialsRepository,
  ProjectsRepository,
} from '@promethee/database'
import { artifactsRoutes } from '../artifacts/routes.js'
import type { ArtifactStorage } from '../artifacts/routes.js'
import { projectsRoutes } from '../projects/routes.js'
import { inventoryRoutes } from '../inventory/routes.js'
import { materialsRoutes } from '../materials/routes.js'
import { curriculumRoutes } from '../curriculum/routes.js'
import { createEventBus } from '../events/bus.js'
import type { EventBus } from '../events/bus.js'
import { eventsRoutes } from '../events/routes.js'
import { verifyPassword } from './password.js'
import { accountAge } from './age.js'

export interface AuthOptions {
  repository: AuthRepository
  origins: ReadonlySet<string>
  curriculum?: CurriculumRepository
  projects?: ProjectsRepository
  artifacts?: ArtifactStorage
  inventory?: InventoryRepository
  materials?: MaterialsRepository
  /** Broadcasts the notices of the event stream; one bus per application. */
  events?: EventBus
  /** Delay between the session checks of an event stream. */
  eventHeartbeatMs?: number
}

const sessionSeconds = 12 * 60 * 60
const windowMs = 15 * 60 * 1000
const attemptLimit = 10
const cookieName = 'promethee_session'

function digest(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

function sessionHash(request: FastifyRequest) {
  const token = request.headers.cookie?.match(
    /(?:^|;\s*)promethee_session=([a-f0-9]{64})(?=;|$)/,
  )?.[1]
  return token ? digest(token) : undefined
}

/** Public profile of an account: the age replaces the birth month. */
function toProfile(
  account: Omit<Profile, 'age'> & {
    birthYear: number | null
    birthMonth: number | null
  },
  now: Date,
): Profile {
  return {
    id: account.id,
    username: account.username,
    displayName: account.displayName,
    role: account.role,
    age: accountAge(account, now),
  }
}

function sessionCookie(token: string, maxAge: number, origin: string) {
  return `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${origin.startsWith('https:') ? '; Secure' : ''}`
}

export const authRoutes: FastifyPluginAsync<AuthOptions> = async (
  instance,
  {
    repository,
    origins,
    curriculum,
    projects,
    artifacts,
    inventory,
    materials,
    events = createEventBus(instance.log),
    eventHeartbeatMs,
  },
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>()
  const attempts = new Map<string, { expiresAt: number; count: number }>()
  let activeChecks = 0

  app.addHook('onRequest', async (request, reply) => {
    reply.header('Cache-Control', 'no-store')
    if (
      !['GET', 'HEAD', 'OPTIONS'].includes(request.method) &&
      !origins.has(request.headers.origin ?? '')
    ) {
      return reply.status(403).send({ error: { code: 'FORBIDDEN' } })
    }
  })

  async function getProfile(request: FastifyRequest) {
    const hash = sessionHash(request)
    if (!hash) return null
    const now = new Date()
    const account = await repository.findProfile(hash, now)
    return account && toProfile(account, now)
  }

  if (curriculum)
    await app.register(curriculumRoutes, { repository: curriculum, getProfile })
  if (projects)
    await app.register(projectsRoutes, {
      repository: projects,
      getProfile,
      events,
    })
  if (inventory)
    await app.register(inventoryRoutes, {
      repository: inventory,
      getProfile,
      events,
    })
  if (materials)
    await app.register(materialsRoutes, {
      repository: materials,
      getProfile,
      events,
    })
  await app.register(eventsRoutes, {
    bus: events,
    getProfile,
    heartbeatMs: eventHeartbeatMs,
  })

  if (artifacts)
    await app.register(artifactsRoutes, { ...artifacts, getProfile })

  app.post(
    '/auth/login',
    {
      bodyLimit: 4096,
      schema: {
        body: loginSchema,
        response: {
          200: profileSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          429: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const now = Date.now()
      for (const [ip, bucket] of attempts) {
        if (bucket.expiresAt <= now) attempts.delete(ip)
      }
      const ip = request.ip
      const bucket = attempts.get(ip) ?? { expiresAt: now + windowMs, count: 0 }
      if (
        bucket.count >= attemptLimit ||
        activeChecks >= 2 ||
        (!attempts.has(ip) && attempts.size >= 1000)
      ) {
        reply.header(
          'Retry-After',
          bucket.count >= attemptLimit
            ? Math.ceil((bucket.expiresAt - now) / 1000)
            : 5,
        )
        return reply.status(429).send({ error: { code: 'TOO_MANY_ATTEMPTS' } })
      }
      bucket.count++
      attempts.set(ip, bucket)
      activeChecks++
      try {
        const account = await repository.findAccount(request.body.email)
        if (
          !(await verifyPassword(
            request.body.password,
            account?.passwordHash,
          )) ||
          !account
        ) {
          return reply
            .status(401)
            .send({ error: { code: 'INVALID_CREDENTIALS' } })
        }
        const token = randomBytes(32).toString('hex')
        await repository.createSession(
          account.id,
          digest(token),
          new Date(now + sessionSeconds * 1000),
          new Date(now),
          sessionHash(request),
        )
        bucket.count--
        reply.header(
          'Set-Cookie',
          sessionCookie(token, sessionSeconds, request.headers.origin ?? ''),
        )
        return reply.status(200).send(toProfile(account, new Date(now)))
      } finally {
        activeChecks--
      }
    },
  )

  app.post(
    '/auth/logout',
    { schema: { response: { 204: z.undefined(), 403: errorSchema } } },
    async (request, reply) => {
      const hash = sessionHash(request)
      if (hash) await repository.revokeSession(hash)
      reply.header(
        'Set-Cookie',
        sessionCookie('', 0, request.headers.origin ?? ''),
      )
      return reply.status(204).send()
    },
  )

  app.get(
    '/me',
    { schema: { response: { 200: profileSchema, 401: errorSchema } } },
    async (request, reply) => {
      const profile = await getProfile(request)
      if (!profile)
        return reply.status(401).send({ error: { code: 'UNAUTHENTICATED' } })
      return reply.status(200).send(profile)
    },
  )

  app.get(
    '/me/photo',
    { schema: { response: { 200: profilePhotoSchema, 401: errorSchema } } },
    async (request, reply) => {
      const profile = await getProfile(request)
      if (!profile)
        return reply.status(401).send({ error: { code: 'UNAUTHENTICATED' } })
      return { image: await repository.getProfilePhoto(profile.id) }
    },
  )

  app.post(
    '/me/photo',
    {
      bodyLimit: 4 * Math.ceil(maxProfilePhotoBytes / 3) + 32,
      schema: {
        body: profilePhotoSchema,
        response: {
          200: profilePhotoSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const profile = await getProfile(request)
      if (!profile)
        return reply.status(401).send({ error: { code: 'UNAUTHENTICATED' } })
      const { image } = request.body
      if (image !== null) {
        const bytes = Buffer.from(image, 'base64')
        if (
          bytes.length < 5 ||
          bytes.length > maxProfilePhotoBytes ||
          bytes.readUIntBE(0, 3) !== 0xffd8ff ||
          bytes.readUInt16BE(bytes.length - 2) !== 0xffd9
        ) {
          return reply.status(400).send({ error: { code: 'INVALID_REQUEST' } })
        }
      }
      await repository.setProfilePhoto(profile.id, image)
      return { image }
    },
  )

  app.get(
    '/users',
    {
      schema: {
        response: { 200: profilesSchema, 401: errorSchema, 403: errorSchema },
      },
    },
    async (request, reply) => {
      const profile = await getProfile(request)
      if (!profile)
        return reply.status(401).send({ error: { code: 'UNAUTHENTICATED' } })
      if (profile.role !== 'ADMIN')
        return reply.status(403).send({ error: { code: 'FORBIDDEN' } })
      const now = new Date()
      return reply
        .status(200)
        .send(
          (await repository.listProfiles()).map((account) =>
            toProfile(account, now),
          ),
        )
    },
  )
}
