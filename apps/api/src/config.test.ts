import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

const variables = [
  'API_HOST',
  'API_PORT',
  'AUTH_ORIGINS',
  'LOG_LEVEL',
  'ARTIFACTS_DIR',
  'DATABASE_URL',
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
