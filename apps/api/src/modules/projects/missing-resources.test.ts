import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHarness, origin } from '../../test/harness'

let harness: Awaited<ReturnType<typeof createHarness>>
let cookie: string
let project: string

function send(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  url: string,
  payload?: object,
) {
  return harness.app.inject({
    method,
    url: '/api/v1' + url,
    headers: { cookie, origin },
    payload,
  })
}

beforeAll(async () => {
  harness = await createHarness((database) => ({
    projects: database.projects,
  }))
  cookie = (await harness.signIn('LEARNER')).cookie
  project = (
    await send('POST', '/projects', { title: 'Robot', description: '' })
  ).json<{ id: string }>().id
}, 60_000)

afterAll(() => harness?.close())

describe('unknown projects', () => {
  const missing = randomUUID()
  it.each([
    ['GET', `/projects/${missing}/tasks`, undefined],
    ['POST', `/projects/${missing}/tasks`, { title: 'Task', assigneeId: null }],
    ['DELETE', `/projects/${missing}/artifacts/${randomUUID()}`, undefined],
  ] as const)('%s %s returns 404', async (method, url, payload) => {
    const response = await send(method, url, payload)
    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ error: { code: 'NOT_FOUND' } })
  })
})

describe('task updates', () => {
  it('rejects an unknown assignee without changing the task', async () => {
    const task = (
      await send('POST', `/projects/${project}/tasks`, {
        title: 'Wheels',
        assigneeId: null,
      })
    ).json<{ id: string; version: number }>()
    const response = await send(
      'PATCH',
      `/projects/${project}/tasks/${task.id}`,
      { version: task.version, status: 'DONE', assigneeId: randomUUID() },
    )
    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({ error: { code: 'INVALID_REQUEST' } })
    const board = (await send('GET', `/projects/${project}/tasks`)).json<{
      tasks: { id: string; status: string; version: number }[]
    }>()
    expect(board.tasks).toEqual([
      expect.objectContaining({ id: task.id, status: 'TODO', version: 1 }),
    ])
  })

  it('returns 404 for an unknown task', async () => {
    const response = await send(
      'PATCH',
      `/projects/${project}/tasks/${randomUUID()}`,
      { version: 1, status: 'DONE', assigneeId: null },
    )
    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ error: { code: 'NOT_FOUND' } })
  })
})
