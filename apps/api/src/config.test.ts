import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

const variables = [
  'API_HOST',
  'API_PORT',
  'AUTH_ORIGINS',
  'LOG_LEVEL',
  'ARTIFACTS_DIR',
  'DATABASE_URL',
  'AI_KEYRING_FILE',
  'PROMETHEE_TEST_KEY_VERIFIER',
  'PROMETHEE_TEST_AGENT_MODEL',
  'AI_GATEWAY_API_KEY',
  'VERCEL_OIDC_TOKEN',
  'NODE_ENV',
] as const

async function load(
  values: Partial<Record<(typeof variables)[number], string>>,
) {
  vi.resetModules()
  for (const name of variables) vi.stubEnv(name, values[name])
  return (await import('./config')).environment
}

afterEach(() => vi.unstubAllEnvs())

describe('environment', () => {
  it('applies local defaults', async () => {
    expect(await load({})).toEqual({
      API_HOST: '127.0.0.1',
      API_PORT: 3101,
      AUTH_ORIGINS: [
        'http://127.0.0.1:5173',
        'http://localhost:5173',
        'http://127.0.0.1:8080',
        'http://localhost:8080',
      ],
      LOG_LEVEL: 'info',
      ARTIFACTS_DIR: resolve('../../data/artifacts'),
      DATABASE_URL: `file:${resolve('../../data/promethee.db')}`,
    })
  })

  it('accepts explicit values and trims the origin list', async () => {
    expect(
      await load({
        API_HOST: '0.0.0.0',
        API_PORT: '8080',
        AUTH_ORIGINS: ' https://atelier.example , http://[::1]:5173',
        LOG_LEVEL: 'silent',
        ARTIFACTS_DIR: '/srv/files',
        DATABASE_URL: 'file:///srv/promethee.db',
      }),
    ).toEqual({
      API_HOST: '0.0.0.0',
      API_PORT: 8080,
      AUTH_ORIGINS: ['https://atelier.example', 'http://[::1]:5173'],
      LOG_LEVEL: 'silent',
      ARTIFACTS_DIR: '/srv/files',
      DATABASE_URL: 'file:///srv/promethee.db',
    })
  })

  it('reads the keyring file, an empty value meaning none', async () => {
    expect(
      await load({ AI_KEYRING_FILE: '/run/secrets/promethee/ai-keyring' }),
    ).toMatchObject({ AI_KEYRING_FILE: '/run/secrets/promethee/ai-keyring' })
    expect((await load({ AI_KEYRING_FILE: '' })).AI_KEYRING_FILE).toBe(
      undefined,
    )
  })

  it('keeps the stand-in verifier under NODE_ENV=test only', async () => {
    expect(
      await load({ PROMETHEE_TEST_KEY_VERIFIER: 'stub', NODE_ENV: 'test' }),
    ).toMatchObject({ PROMETHEE_TEST_KEY_VERIFIER: 'stub' })
    for (const NODE_ENV of ['production', 'development', undefined])
      await expect(
        load({ PROMETHEE_TEST_KEY_VERIFIER: 'stub', NODE_ENV }),
      ).rejects.toThrow(
        'PROMETHEE_TEST_KEY_VERIFIER is accepted under NODE_ENV=test only',
      )
    await expect(
      load({ PROMETHEE_TEST_KEY_VERIFIER: 'real', NODE_ENV: 'test' }),
    ).rejects.toThrow()
  })

  it('keeps the stand-in model under NODE_ENV=test only', async () => {
    expect(
      await load({ PROMETHEE_TEST_AGENT_MODEL: 'echo', NODE_ENV: 'test' }),
    ).toMatchObject({ PROMETHEE_TEST_AGENT_MODEL: 'echo' })
    for (const NODE_ENV of ['production', 'development', undefined])
      await expect(
        load({ PROMETHEE_TEST_AGENT_MODEL: 'echo', NODE_ENV }),
      ).rejects.toThrow(
        'PROMETHEE_TEST_AGENT_MODEL is accepted under NODE_ENV=test only',
      )
    await expect(
      load({ PROMETHEE_TEST_AGENT_MODEL: 'claude', NODE_ENV: 'test' }),
    ).rejects.toThrow()
  })

  // The assistant never goes through the Vercel gateway (ADR 0006).
  it.each([
    ['AI_GATEWAY_API_KEY', 'gateway-fake-value'],
    ['AI_GATEWAY_API_KEY', ''],
    ['VERCEL_OIDC_TOKEN', 'oidc-fake-value'],
  ] as const)('refuses to start with %s set to %j', async (name, value) => {
    await expect(load({ [name]: value })).rejects.toThrow(
      `${name} must not be set (ADR 0006)`,
    )
  })

  it.each([
    ['a public host', { API_HOST: '192.168.1.2' }],
    ['a port out of range', { API_PORT: '70000' }],
    ['a fractional port', { API_PORT: '80.5' }],
    [
      'plain HTTP on a remote origin',
      { AUTH_ORIGINS: 'http://atelier.example' },
    ],
    ['an origin with a path', { AUTH_ORIGINS: 'https://atelier.example/app' }],
    ['an origin that is not a URL', { AUTH_ORIGINS: 'atelier' }],
    ['an unknown log level', { LOG_LEVEL: 'verbose' }],
    ['an empty artifacts directory', { ARTIFACTS_DIR: '' }],
    ['a relative database file', { DATABASE_URL: 'file:data/promethee.db' }],
    ['a non-file database URL', { DATABASE_URL: 'postgres://db/promethee' }],
  ])('rejects %s', async (_name, values) => {
    await expect(load(values)).rejects.toThrow()
  })
})
