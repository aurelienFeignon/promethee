import { join } from 'node:path'
import type { WorkshopPrivilegeCode } from '@promethee/contracts'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../../app'
import { createHarness, origin } from '../../test/harness'
import { routePrivileges, ruleOf } from './route-privileges'
import { anthropicFailure } from '../agent/models'

let harness: Awaited<ReturnType<typeof createHarness>>

beforeAll(async () => {
  harness = await createHarness((database, folder) => ({
    curriculum: database.curriculum,
    projects: database.projects,
    inventory: database.inventory,
    materials: database.materials,
    keyring: {
      repository: database.credentials,
      sealer: null,
      verify: async () => 'unavailable' as const,
    },
    agent: {
      repository: database.agent,
      plans: database.plans,
      models: {
        model: () => {
          throw new Error('No model is called by these checks')
        },
        failureOf: anthropicFailure,
      },
    },
    artifacts: {
      directory: join(folder, 'files'),
      repository: database.artifacts,
    },
  }))
})

afterAll(() => harness?.close())

const routes = Object.entries(routePrivileges).map(([key, rule]) => {
  const [method, url] = key.split(' ') as [string, string]
  return { key, method, url, rule }
})

/** A concrete address of a route: any value fills its parameters. */
const concrete = (url: string) =>
  url.replace(/:(\w+)/g, (_match, name: string) =>
    name.endsWith('Id') || name === 'id'
      ? '9f7d4f08-2d43-4b61-9c39-2f1ab8a0f001'
      : 'freecad',
  )

function call(method: string, url: string, cookie: string, childId?: string) {
  return harness.app.inject({
    method: method as 'GET',
    url: childId ? concrete(url.replace(':childId', childId)) : concrete(url),
    headers: { cookie, origin },
  })
}

const privilegeRoutes = routes.flatMap(({ rule, ...route }) =>
  rule.kind === 'privilege'
    ? [{ ...route, codes: rule.codes as readonly WorkshopPrivilegeCode[] }]
    : [],
)

describe('table « route → code »', () => {
  it('lists only routes that exist', () => {
    for (const { method, url } of routes)
      expect(
        harness.app.hasRoute({ method: method as 'GET', url }),
        `${method} ${url}`,
      ).toBe(true)
  })

  it('stops the application on a route missing from the table', async () => {
    expect(() => ruleOf('GET', '/api/v1/undeclared')).toThrow(
      'Route without an access rule: GET /api/v1/undeclared',
    )
    // The check runs as the route is added, before the server starts.
    const app = await createApp({ checkDatabase: async () => 0 })
    expect(() => app.get('/api/v1/undeclared', () => 'open')).toThrow(
      /Route without an access rule/,
    )
    await app.close()
    expect(ruleOf('HEAD', '/api/v1/paths')).toEqual(
      routePrivileges['GET /api/v1/paths'],
    )
    expect(ruleOf('GET', '/api/docs/json')).toBeNull()
  })

  // A child without any privilege: refused on every route of the workshop,
  // for want of the code, and on every route of the adults.
  it.each(privilegeRoutes)(
    'refuses $key to a child without its privilege',
    async ({ method, url, codes }) => {
      const child = await harness.signIn('CHILD', { grants: [] })
      const response = await call(method, url, child.cookie)
      expect(response.statusCode).toBe(403)
      expect(response.json()).toEqual({
        error: {
          code: 'PRIVILEGE_REQUIRED',
          params: { privilege: codes[0] },
        },
      })
    },
  )

  // A route needing several codes refuses a child missing any one of them.
  it.each(
    privilegeRoutes
      .filter(({ codes }) => codes.length > 1)
      .flatMap(({ codes, ...route }) =>
        codes.map((missing) => ({ ...route, codes, missing })),
      ),
  )(
    'refuses $key to a child without $missing',
    async ({ method, url, codes, missing }) => {
      const child = await harness.signIn('CHILD', {
        grants: codes.filter((code) => code !== missing),
      })
      const response = await call(method, url, child.cookie)
      expect(response.statusCode).toBe(403)
      expect(response.json()).toEqual({
        error: { code: 'PRIVILEGE_REQUIRED', params: { privilege: missing } },
      })
    },
  )

  it.each(
    routes.filter(({ rule }) =>
      ['adult', 'operator', 'guardian'].includes(rule.kind),
    ),
  )('refuses $key to a child', async ({ method, url }) => {
    const child = await harness.signIn('CHILD')
    const response = await call(method, url, child.cookie)
    expect(response.statusCode).toBe(403)
    expect(response.json()).toEqual({ error: { code: 'FORBIDDEN' } })
  })

  // The assistant: a child without a grant in force of `ai.chat` (ADR
  // 0006, T5) is refused by name, its workshop codes notwithstanding.
  it.each(routes.filter(({ rule }) => rule.kind === 'assistant'))(
    'refuses $key to a child without ai.chat',
    async ({ method, url }) => {
      const child = await harness.signIn('CHILD')
      const response = await call(method, url, child.cookie)
      expect(response.statusCode).toBe(403)
      expect(response.json()).toEqual({
        error: { code: 'PRIVILEGE_REQUIRED', params: { privilege: 'ai.chat' } },
      })
    },
  )

  it.each(routes.filter(({ rule }) => rule.kind === 'operator'))(
    'refuses $key to an adult who is not the operator',
    async ({ method, url }) => {
      const adult = await harness.signIn('PARENT', { operator: false })
      expect((await call(method, url, adult.cookie)).statusCode).toBe(403)
    },
  )

  it.each(routes.filter(({ rule }) => rule.kind === 'child'))(
    'refuses $key to an adult',
    async ({ method, url }) => {
      const adult = await harness.signIn('PARENT')
      const response = await call(method, url, adult.cookie)
      expect(response.statusCode).toBe(403)
      expect(response.json()).toEqual({ error: { code: 'FORBIDDEN' } })
    },
  )

  // Every route on a child needs a link to it, the operator's included.
  it.each(routes.filter(({ rule }) => rule.kind === 'guardian'))(
    'refuses $key to an adult not linked to the child',
    async ({ method, url }) => {
      const child = await harness.signIn('CHILD')
      const stranger = await harness.signIn('PARENT')
      const response = await call(method, url, stranger.cookie, child.id)
      expect(response.statusCode).toBe(403)
      expect(response.json()).toEqual({ error: { code: 'FORBIDDEN' } })
    },
  )

  it.each(privilegeRoutes)(
    'lets $key through with exactly its codes',
    async ({ method, url, codes }) => {
      // The table names workshop codes only: the assistant's routes have
      // a rule of their own.
      const child = await harness.signIn('CHILD', { grants: codes })
      const response = await call(method, url, child.cookie)
      // The handler answers: a missing resource or an invalid body, never
      // a refusal, an unknown route nor a failure.
      expect(response.statusCode).toBeLessThan(500)
      expect(response.statusCode).not.toBe(403)
      if (response.statusCode === 404)
        expect(response.json()).toEqual({ error: { code: 'NOT_FOUND' } })
    },
  )

  // Pending accounts only reach the routes outside the privileges.
  it.each(
    routes.filter(
      ({ rule }) => rule.kind !== 'public' && rule.kind !== 'session',
    ),
  )('refuses $key to a pending account', async ({ method, url }) => {
    const pending = await harness.signIn('CHILD', {
      status: 'PENDING_CLAIM',
    })
    const response = await call(method, url, pending.cookie)
    expect(response.statusCode).toBe(403)
    expect(response.json()).toEqual({ error: { code: 'ACCOUNT_PENDING' } })
  })

  it.each(routes.filter(({ rule }) => rule.kind !== 'public'))(
    'asks $key for a session',
    async ({ method, url }) => {
      const response = await call(method, url, '')
      expect(response.statusCode).toBe(401)
    },
  )
})
