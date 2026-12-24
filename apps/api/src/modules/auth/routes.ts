import { createHash, randomBytes } from 'node:crypto'
import { z } from 'zod'
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import {
  deviceKeySchema,
  deviceSignInResultSchema,
  deviceSignInSchema,
  devicesSchema,
  errorSchema,
  loginSchema,
  maxDevicesPerAccount,
  maxProfilePhotoBytes,
  profilePhotoSchema,
  profileSchema,
  profilesSchema,
} from '@promethee/contracts'
import type { Device, Profile } from '@promethee/contracts'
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

type Account = NonNullable<Awaited<ReturnType<AuthRepository['findAccount']>>>

declare module 'fastify' {
  interface FastifyContextConfig {
    /** The route signs a device in: native clients send no Origin. */
    deviceSignIn?: boolean
  }
}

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

/**
 * A request with a Bearer Authorization header is authenticated by it
 * alone: its cookies are ignored, so a device key never mixes with a
 * browser session. Other schemes, such as cached Basic credentials, are
 * ignored and leave the request to its cookie and origin checks.
 *
 * The key is parsed and hashed once per request: null without the Bearer
 * scheme, no hash when the key is malformed.
 */
const bearers = new WeakMap<FastifyRequest, { hash?: string } | null>()

function bearer(request: FastifyRequest) {
  let key = bearers.get(request)
  if (key === undefined) {
    const header = request.headers.authorization ?? ''
    const token = /^Bearer ([a-f0-9]{64})$/.exec(header)?.[1]
    key = /^Bearer\b/i.test(header)
      ? { hash: token ? digest(token) : undefined }
      : null
    bearers.set(request, key)
  }
  return key
}

function sessionHash(request: FastifyRequest) {
  if (bearer(request)) return undefined
  const token = request.headers.cookie?.match(
    /(?:^|;\s*)promethee_session=([a-f0-9]{64})(?=;|$)/,
  )?.[1]
  return token ? digest(token) : undefined
}

function newToken() {
  const token = randomBytes(32).toString('hex')
  return { token, hash: digest(token) }
}

function toDevice(
  device: { id: string; name: string; createdAt: Date; lastUsedAt: Date },
  currentId?: string,
): Device {
  return {
    id: device.id,
    name: device.name,
    createdAt: device.createdAt.toISOString(),
    lastUsedAt: device.lastUsedAt.toISOString(),
    current: device.id === currentId,
  }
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
    const origin = request.headers.origin
    if (
      !['GET', 'HEAD', 'OPTIONS'].includes(request.method) &&
      !origins.has(origin ?? '') &&
      // A browser cannot add a Bearer key to a cross-site request without
      // a CORS preflight, which the API never grants; it may replay cached
      // Basic credentials, which therefore do not lift the check.
      bearer(request)?.hash === undefined &&
      // The device sign-in sets no cookie and returns its key in the body;
      // a native client sends no Origin, a foreign page is still refused.
      !(origin === undefined && request.routeOptions.config.deviceSignIn)
    ) {
      return reply.status(403).send({ error: { code: 'FORBIDDEN' } })
    }
  })

  /** Profile of the session cookie or of the device key, and that device. */
  async function authenticate(request: FastifyRequest): Promise<{
    profile: Profile
    device?: { id: string; keyHash: string }
  } | null> {
    const now = new Date()
    const key = bearer(request)
    if (key) {
      const { hash } = key
      const found = hash && (await repository.findDeviceProfile(hash, now))
      return found
        ? {
            profile: toProfile(found.user, now),
            device: { id: found.deviceId, keyHash: hash },
          }
        : null
    }
    const hash = sessionHash(request)
    const account = hash && (await repository.findProfile(hash, now))
    return account ? { profile: toProfile(account, now) } : null
  }

  async function getProfile(request: FastifyRequest) {
    return (await authenticate(request))?.profile ?? null
  }

  /**
   * Checks a password under the per-address attempt limit shared by the
   * browser and device sign-ins, then lets `signIn` answer.
   */
  async function checkPassword(
    request: FastifyRequest,
    reply: FastifyReply,
    credentials: { email: string; password: string },
    signIn: (account: Account, now: number) => Promise<void>,
  ): Promise<void> {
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
      reply.status(429).send({ error: { code: 'TOO_MANY_ATTEMPTS' } })
      return
    }
    bucket.count++
    attempts.set(ip, bucket)
    activeChecks++
    try {
      const account = await repository.findAccount(credentials.email)
      if (
        !(await verifyPassword(credentials.password, account?.passwordHash)) ||
        !account
      ) {
        reply.status(401).send({ error: { code: 'INVALID_CREDENTIALS' } })
        return
      }
      bucket.count--
      await signIn(account, now)
    } finally {
      activeChecks--
    }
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
      await checkPassword(
        request,
        reply,
        request.body,
        async (account, now) => {
          const { token, hash } = newToken()
          await repository.createSession(
            account.id,
            hash,
            new Date(now + sessionSeconds * 1000),
            new Date(now),
            sessionHash(request),
          )
          reply.header(
            'Set-Cookie',
            sessionCookie(token, sessionSeconds, request.headers.origin ?? ''),
          )
          reply.status(200).send(toProfile(account, new Date(now)))
        },
      )
      return reply
    },
  )

  app.post(
    '/auth/devices',
    {
      bodyLimit: 4096,
      config: { deviceSignIn: true },
      schema: {
        body: deviceSignInSchema,
        response: {
          201: deviceSignInResultSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          409: errorSchema,
          429: errorSchema,
        },
      },
    },
    async (request, reply) => {
      await checkPassword(
        request,
        reply,
        request.body,
        async (account, now) => {
          const { token, hash } = newToken()
          const device = await repository.createDevice(
            account.id,
            request.body.deviceName,
            hash,
            new Date(now),
            maxDevicesPerAccount,
          )
          if (!device)
            reply.status(409).send({
              error: {
                code: 'DEVICE_LIMIT',
                params: { limit: maxDevicesPerAccount },
              },
            })
          else
            reply.status(201).send({
              device: toDevice(device, device.id),
              token,
              profile: toProfile(account, new Date(now)),
            })
        },
      )
      return reply
    },
  )

  app.get(
    '/auth/devices',
    { schema: { response: { 200: devicesSchema, 401: errorSchema } } },
    async (request, reply) => {
      const auth = await authenticate(request)
      if (!auth)
        return reply.status(401).send({ error: { code: 'UNAUTHENTICATED' } })
      return (await repository.listDevices(auth.profile.id, new Date())).map(
        (device) => toDevice(device, auth.device?.id),
      )
    },
  )

  app.delete(
    '/auth/devices/:id',
    {
      schema: {
        params: z.object({ id: z.uuid() }),
        response: {
          204: z.undefined(),
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const profile = await getProfile(request)
      if (!profile)
        return reply.status(401).send({ error: { code: 'UNAUTHENTICATED' } })
      if (
        !(await repository.revokeDevice(
          profile.id,
          request.params.id,
          new Date(),
        ))
      )
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      return reply.status(204).send()
    },
  )

  app.post(
    '/auth/devices/current/token',
    {
      schema: {
        response: {
          200: deviceKeySchema,
          401: errorSchema,
          403: errorSchema,
          409: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const auth = await authenticate(request)
      if (!auth)
        return reply.status(401).send({ error: { code: 'UNAUTHENTICATED' } })
      // A browser session has no device key to replace.
      if (!auth.device)
        return reply.status(403).send({ error: { code: 'FORBIDDEN' } })
      const { token, hash } = newToken()
      const device = await repository.rotateDevice(
        auth.device.id,
        auth.device.keyHash,
        hash,
        new Date(),
      )
      // Revoked, or replaced meanwhile by the first use of a pending key.
      if (!device)
        return reply.status(409).send({ error: { code: 'CONFLICT' } })
      return { device: toDevice(device, device.id), token }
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
