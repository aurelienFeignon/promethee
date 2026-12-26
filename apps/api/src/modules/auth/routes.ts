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
  signUpRequestSchema,
  signUpSchema,
} from '@promethee/contracts'
import type { Device, Profile } from '@promethee/contracts'
import type {
  AccountsRepository,
  AuthRepository,
  CurriculumRepository,
  InventoryRepository,
  MaterialsRepository,
  ProjectsRepository,
} from '@promethee/database'
import { artifactsRoutes } from '../artifacts/routes.js'
import { createMeshChecker } from '../artifacts/mesh-check.js'
import type { ArtifactStorage } from '../artifacts/routes.js'
import { projectsRoutes } from '../projects/routes.js'
import { inventoryRoutes } from '../inventory/routes.js'
import { materialsRoutes } from '../materials/routes.js'
import { curriculumRoutes } from '../curriculum/routes.js'
import { createParentCodeChecker } from '../parent-code/checker.js'
import { printRoutes } from '../print/routes.js'
import { circuitRoutes } from '../circuit/routes.js'
import { createEventBus, notifier } from '../events/bus.js'
import type { EventBus } from '../events/bus.js'
import { eventsRoutes } from '../events/routes.js'
import { hashPassword, verifyPassword } from './password.js'
import { accountAge, effectiveMode, isChildBirth } from './age.js'
import {
  authorize,
  heldPrivileges,
  isAdult,
  toActor,
} from '../access/access.js'
import type { Actor } from '../access/access.js'
import { ruleOf } from '../access/route-privileges.js'
import { accountsRoutes } from '../accounts/routes.js'
import { startPurge } from '../accounts/purge.js'
import { createAttemptLimiter, refuseAttempt } from './attempts.js'
import { createReconfirmations } from './reconfirmations.js'
import { keyringRoutes } from '../keyring/routes.js'
import type { KeyringOptions } from '../keyring/routes.js'
import { agentRoutes } from '../agent/routes.js'
import type { AgentOptions } from '../agent/routes.js'

type Account = NonNullable<Awaited<ReturnType<AuthRepository['findAccount']>>>
type ProfileRecord = Omit<Account, 'passwordHash'>

/** Account of an authenticated request, read once by the access hook. */
export interface Authenticated {
  account: ProfileRecord
  actor: Actor
  profile: Profile
  /** Hash of the session cookie or of the device key. */
  credential: string
  device?: { id: string; keyHash: string }
}

declare module 'fastify' {
  interface FastifyContextConfig {
    /** The route signs a device in: native clients send no Origin. */
    deviceSignIn?: boolean
  }
}

export interface AuthOptions {
  repository: AuthRepository
  accounts: AccountsRepository
  origins: ReadonlySet<string>
  curriculum?: CurriculumRepository
  projects?: ProjectsRepository
  artifacts?: ArtifactStorage
  inventory?: InventoryRepository
  materials?: MaterialsRepository
  /** Provider keys of the adults (ADR 0006). */
  keyring?: KeyringOptions
  /** Conversations of the adults with the assistant (ADR 0006, T3). */
  agent?: AgentOptions
  /** Broadcasts the notices of the event stream; one bus per application. */
  events?: EventBus
  /** Delay between the session checks of an event stream. */
  eventHeartbeatMs?: number
  /** Delay between two purges of the pending accounts; daily by default. */
  purgeIntervalMs?: number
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

/**
 * Public profile of an account: the age replaces the birth month, and the
 * codes it may use now come with it. A role left from before the migration
 * shows as a child without privileges.
 */
export function toProfile(account: ProfileRecord, now: Date): Profile {
  const actor = toActor(account)
  const assistant = actor.role === 'CHILD' ? actor.assistant : null
  return {
    id: account.id,
    username: account.username,
    displayName: account.displayName,
    role: account.role === 'PARENT' ? 'PARENT' : 'CHILD',
    status: account.status,
    operator: account.isOperator,
    age: accountAge(account, now),
    privileges: heldPrivileges(actor),
    // A child sees its assistant once granted, its agreement pending or
    // not; the field is absent otherwise.
    ...(assistant?.consented &&
      assistant.noticeVersion && {
        assistant: {
          // The mode it works in now (A3), not the one stored.
          mode: effectiveMode(assistant.mode, actor.birth, now),
          assented: assistant.assented,
          noticeVersion: assistant.noticeVersion,
        },
      }),
  }
}

function sessionCookie(token: string, maxAge: number, origin: string) {
  return `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${origin.startsWith('https:') ? '; Secure' : ''}`
}

export const authRoutes: FastifyPluginAsync<AuthOptions> = async (
  instance,
  {
    repository,
    accounts,
    origins,
    curriculum,
    projects,
    artifacts,
    inventory,
    materials,
    keyring,
    agent,
    events = createEventBus(instance.log),
    eventHeartbeatMs,
    purgeIntervalMs,
  },
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>()
  // Password checks by source address, shared by the browser and device
  // sign-ins and the reconfirmation: 10 in 15 minutes.
  const signIns = createAttemptLimiter({ limit: attemptLimit, windowMs })
  let activeChecks = 0
  /** Accounts authenticated by the access hook, for this request only. */
  const requests = new WeakMap<FastifyRequest, Authenticated>()
  // Sign-ups by source address: 10 in 15 minutes, as the sign-in.
  const signUps = createAttemptLimiter({ limit: attemptLimit, windowMs })
  startPurge(
    instance,
    agent
      ? [accounts, agent.repository, ...(agent.plans ? [agent.plans] : [])]
      : [accounts],
    purgeIntervalMs,
  )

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

  function authenticated(
    account: ProfileRecord,
    credential: string,
    now: Date,
    device?: Authenticated['device'],
  ): Authenticated {
    return {
      account,
      actor: toActor(account),
      profile: toProfile(account, now),
      credential,
      device,
    }
  }

  /**
   * Account of the session cookie or of the device key, and that device,
   * read from the database at each call: a revocation applies at once.
   */
  async function authenticate(
    request: FastifyRequest,
  ): Promise<Authenticated | null> {
    const now = new Date()
    const key = bearer(request)
    if (key) {
      const { hash } = key
      const found = hash && (await repository.findDeviceProfile(hash, now))
      return found
        ? authenticated(found.user, hash, now, {
            id: found.deviceId,
            keyHash: hash,
          })
        : null
    }
    const hash = sessionHash(request)
    const account = hash && (await repository.findProfile(hash, now))
    return account ? authenticated(account, hash, now) : null
  }

  // Checks the rule of every route but the public ones before its handler
  // (ADR 0003). A child refused for want of a code leaves an entry in its
  // journal.
  app.addHook('onRequest', async (request, reply) => {
    const { url } = request.routeOptions
    const rule = url && ruleOf(request.method, url)
    if (!rule || rule.kind === 'public') return
    const auth = await authenticate(request)
    const decision = authorize(auth?.actor ?? null, rule, {
      params: request.params as Record<string, string | undefined>,
    })
    if (!decision.allowed) {
      const { privilege } = decision
      if (privilege && auth?.actor.role === 'CHILD')
        await accounts
          .recordDenied(auth.actor.id, privilege, new Date())
          .catch((error: unknown) =>
            request.log.warn({ err: error }, 'Denied use not journaled'),
          )
      return reply.status(decision.status).send({
        error: {
          code: decision.code,
          ...(privilege && { params: { privilege } }),
        },
      })
    }
    if (auth) requests.set(request, auth)
  })

  /** The account the access hook authenticated for this request. */
  function authOf(request: FastifyRequest) {
    const auth = requests.get(request)
    if (!auth) throw new Error('The access hook did not run')
    return auth
  }

  const profileOf = (request: FastifyRequest) => authOf(request).profile
  const notify = notifier(events, profileOf)

  /** Account read again, for the checks of a long event stream. */
  async function currentActor(request: FastifyRequest) {
    return (await authenticate(request))?.actor ?? null
  }

  /**
   * Checks a password under the per-address attempt limit shared by the
   * browser and device sign-ins, then lets `signIn` answer.
   */
  async function checkPassword(
    request: FastifyRequest,
    reply: FastifyReply,
    credentials: { email?: string; username?: string; password: string },
    signIn: (account: Account, now: number) => Promise<void>,
  ): Promise<void> {
    const now = Date.now()
    // At most two password hashes at once: a third waits without spending
    // an attempt.
    const attempt =
      activeChecks >= 2
        ? ({ allowed: false, retryAfter: 5 } as const)
        : signIns.take(request.ip, now)
    if (!attempt.allowed) {
      void refuseAttempt(reply, attempt)
      return
    }
    activeChecks++
    try {
      const { email, username, password } = credentials
      const account = await repository.findAccount(
        email === undefined ? { username: username! } : { email },
      )
      if (
        !(await verifyPassword(password, account?.passwordHash)) ||
        !account
      ) {
        reply.status(401).send({ error: { code: 'INVALID_CREDENTIALS' } })
        return
      }
      signIns.release(request.ip)
      await signIn(account, now)
    } finally {
      activeChecks--
    }
  }

  if (curriculum)
    await app.register(curriculumRoutes, {
      repository: curriculum,
      profileOf,
      reviewableChildren: async (profile) =>
        profile.operator ? null : accounts.listChildIds(profile.id),
    })
  if (projects)
    await app.register(projectsRoutes, {
      repository: projects,
      profileOf,
      events,
    })
  if (inventory)
    await app.register(inventoryRoutes, {
      repository: inventory,
      profileOf,
      events,
    })
  if (materials)
    await app.register(materialsRoutes, {
      repository: materials,
      profileOf,
      events,
    })
  await app.register(eventsRoutes, {
    bus: events,
    profileOf,
    currentActor,
    heartbeatMs: eventHeartbeatMs,
  })

  // One check of the meshes, one at a time, for the uploads of the
  // templates (T7) and the print slips (T8).
  const storage = artifacts && {
    ...artifacts,
    meshChecker:
      artifacts.meshChecker ??
      createMeshChecker(undefined, (details) =>
        instance.log.info(details, 'Mesh checked'),
      ),
  }
  if (storage) await app.register(artifactsRoutes, { ...storage, profileOf })
  // The parent codes typed on a child's device, under one set of limits
  // for the assistant (T5, T6), the templates (T7) and the slip (T8).
  const parentCodes = createParentCodeChecker({ accounts })
  // The print slip of a library file (T8), and the adult who says it
  // started the print: no assistant needed, nothing sent to the printer.
  if (storage && curriculum)
    await app.register(printRoutes, {
      artifacts: storage,
      curriculum,
      accounts,
      authOf,
      parentCodes,
    })
  // The check of a diagram (T9), without the assistant: a pure function
  // over the JSON, and the stock for « il manque ».
  if (inventory && curriculum)
    await app.register(circuitRoutes, { inventory, curriculum, authOf })

  /** Opens a browser session for `account` and answers with its profile. */
  async function openSession(
    request: FastifyRequest,
    reply: FastifyReply,
    account: ProfileRecord,
    now: number,
    status: 200 | 201,
  ) {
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
    reply.status(status).send(toProfile(account, new Date(now)))
  }

  /**
   * Checks the password of the signed-in adult under the sign-in attempt
   * limit: true when it matches, otherwise the reply is sent.
   */
  async function confirmPassword(
    request: FastifyRequest,
    reply: FastifyReply,
    password: string,
  ) {
    const { account } = authOf(request)
    let confirmed = false
    await checkPassword(
      request,
      reply,
      { username: account.username, password },
      // The account found by its own identifier is the caller's.
      async () => {
        confirmed = true
      },
    )
    return confirmed
  }

  const reconfirmations = createReconfirmations()
  // A change of access (a right, a key) checks the assistant's turns
  // under way again at once (T5).
  // Limited to the turns involving `accountId` when one is named.
  const accessListeners: ((accountId?: string) => void)[] = []
  const accessChanged = (accountId?: string) => {
    for (const listener of accessListeners) listener(accountId)
  }
  await app.register(accountsRoutes, {
    accounts,
    auth: repository,
    authOf,
    reconfirmations,
    confirmPassword,
    toDevice,
    accessChanged,
  })
  if (keyring)
    await app.register(keyringRoutes, {
      ...keyring,
      authOf,
      reconfirmations,
      accessChanged,
    })
  if (agent && keyring)
    await app.register(agentRoutes, {
      ...agent,
      credentials: keyring.repository,
      accounts,
      sealer: keyring.sealer,
      // The read tools read through the same functions as the routes.
      tools:
        curriculum && projects && inventory && materials
          ? {
              curriculum,
              projects,
              inventory,
              materials,
              ...(storage && { artifacts: storage.repository }),
            }
          : undefined,
      parentCodes,
      notify: (notice) =>
        events.publish({ type: 'agent.message.completed', ...notice }),
      authOf,
      currentActor,
      onAccessChange: (listener) => void accessListeners.push(listener),
      notifyTask: (request, task) =>
        notify(request, { type: 'task.changed', ...task }),
    })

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
      await checkPassword(request, reply, request.body, (account, now) =>
        openSession(request, reply, account, now, 200),
      )
      return reply
    },
  )

  app.post(
    '/auth/signup',
    {
      bodyLimit: 4096,
      schema: {
        body: signUpSchema,
        response: {
          201: profileSchema,
          202: signUpRequestSchema,
          400: errorSchema,
          403: errorSchema,
          409: errorSchema,
          429: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const attempt = signUps.take(request.ip)
      if (!attempt.allowed) return refuseAttempt(reply, attempt)
      const now = new Date()
      const body = request.body
      if (body.role === 'CHILD') {
        if (!isChildBirth(body.birth, now))
          return reply.status(400).send({ error: { code: 'INVALID_REQUEST' } })
      }
      const account = await accounts.signUp(
        body.role === 'PARENT'
          ? { role: 'PARENT', email: body.email }
          : { role: 'CHILD', username: body.username, birth: body.birth },
        {
          displayName: body.displayName,
          passwordHash: await hashPassword(body.password),
        },
        now,
      )
      // An adult learns nothing of the email: the same answer, no session,
      // and nothing created for a taken one (ADR 0003).
      if (body.role === 'PARENT')
        return reply.status(202).send({ status: 'PENDING_APPROVAL' })
      if (!account)
        return reply.status(409).send({ error: { code: 'IDENTIFIER_TAKEN' } })
      await openSession(request, reply, account, now.getTime(), 201)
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
      const { guardian, ...credentials } = request.body
      await checkPassword(request, reply, credentials, async (account, now) => {
        const actor = toActor(account)
        if (actor.status !== 'ACTIVE') {
          reply.status(403).send({ error: { code: 'ACCOUNT_PENDING' } })
          return
        }
        // A child never enrols a device alone: a linked adult types their
        // own password on it (ADR 0003).
        if (actor.role !== 'PARENT') {
          if (!guardian) {
            reply.status(403).send({ error: { code: 'GUARDIAN_REQUIRED' } })
            return
          }
          let linked = false
          await checkPassword(request, reply, guardian, async (adult) => {
            linked =
              isAdult(toActor(adult)) && actor.guardianIds.includes(adult.id)
            if (!linked)
              reply.status(403).send({ error: { code: 'GUARDIAN_REQUIRED' } })
          })
          if (!linked) return
        } else if (guardian) {
          reply.status(400).send({ error: { code: 'INVALID_REQUEST' } })
          return
        }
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
      })
      return reply
    },
  )

  app.get(
    '/auth/devices',
    {
      schema: {
        response: { 200: devicesSchema, 401: errorSchema, 403: errorSchema },
      },
    },
    async (request) => {
      const auth = authOf(request)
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
      const auth = authOf(request)
      // A child signs its own device out; only an adult manages devices.
      if (!isAdult(auth.actor) && request.params.id !== auth.device?.id)
        return reply.status(403).send({ error: { code: 'FORBIDDEN' } })
      if (
        !(await repository.revokeDevice(
          auth.profile.id,
          request.params.id,
          new Date(),
        ))
      )
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      accessChanged(auth.profile.id)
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
      const auth = authOf(request)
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
      if (hash) {
        await repository.revokeSession(hash)
        accessChanged()
      }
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
    async (request) => authOf(request).profile,
  )

  app.get(
    '/me/photo',
    {
      schema: {
        response: {
          200: profilePhotoSchema,
          401: errorSchema,
          403: errorSchema,
        },
      },
    },
    async (request) => ({
      image: await repository.getProfilePhoto(authOf(request).profile.id),
    }),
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
      const { profile } = authOf(request)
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
      const { actor } = authOf(request)
      // The operator sees the household; another adult, itself and the
      // children linked to it.
      const linked = !actor.operator && (await accounts.listChildIds(actor.id))
      const now = new Date()
      return reply
        .status(200)
        .send(
          (
            await accounts.listHousehold(
              actor.householdId,
              linked ? [actor.id, ...linked] : undefined,
            )
          ).map((account) => toProfile(account, now)),
        )
    },
  )
}
