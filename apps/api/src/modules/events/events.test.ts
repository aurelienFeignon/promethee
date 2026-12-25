import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHarness, origin } from '../../test/harness'
import { maxFailedChecks } from './routes'

type Harness = Awaited<ReturnType<typeof createHarness>>

let harness: Harness
let base: string
// Number of upcoming session checks that fail like a busy database.
let failingChecks = 0

async function start() {
  const started = await createHarness((database, folder) => ({
    repository: {
      ...database.auth,
      findProfile: (...args: Parameters<typeof database.auth.findProfile>) => {
        if (failingChecks === 0) return database.auth.findProfile(...args)
        failingChecks--
        return Promise.reject(new Error('SQLITE_BUSY'))
      },
    },
    projects: database.projects,
    artifacts: {
      directory: join(folder, 'files'),
      repository: database.artifacts,
    },
    eventHeartbeatMs: 40,
  }))
  const address = await started.app.listen({ port: 0, host: '127.0.0.1' })
  return { started, address }
}

beforeAll(async () => {
  const { started, address } = await start()
  harness = started
  base = address
})

afterAll(() => harness?.close())

function openStream(cookie?: string, signal?: AbortSignal, url = base) {
  return fetch(`${url}/api/v1/events`, {
    // Without it, the fetch client keeps aborted streams open next to an
    // idle connection and the server waits for them when it closes.
    headers: { connection: 'close', ...(cookie && { cookie }) },
    signal,
  })
}

/** Splits the stream into frames separated by a blank line. */
function frames(response: Response) {
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  async function next(): Promise<string | null> {
    while (!buffer.includes('\n\n')) {
      const { done, value } = await reader.read()
      if (done) return null
      buffer += value
    }
    const end = buffer.indexOf('\n\n')
    const frame = buffer.slice(0, end)
    buffer = buffer.slice(end + 2)
    return frame
  }
  return {
    next,
    /** The next `data:` frame, parsed; heartbeats are skipped. */
    async nextEvent(): Promise<unknown> {
      for (;;) {
        const frame = await next()
        if (frame === null) throw new Error('The stream ended')
        if (frame.startsWith('data: ')) return JSON.parse(frame.slice(6))
      }
    },
    /** Resolves once the server has ended the stream. */
    async ended() {
      while ((await next()) !== null);
      return true
    },
  }
}

/** Revokes `projects.read` as the guardian would, without its password. */
async function reconfirmAndRevoke(guardianId: string, childId: string) {
  await harness.database.accounts.changePrivileges(
    childId,
    guardianId,
    { grant: [], revoke: ['projects.read'] },
    new Date(),
  )
}

function send(
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  url: string,
  cookie: string,
  payload?: object,
) {
  return harness.app.inject({
    method,
    url: '/api/v1' + url,
    headers: { cookie, origin },
    payload,
  })
}

describe('GET /api/v1/events', () => {
  it('refuses a pending account and filters the notices by its privileges', async () => {
    const pending = await harness.signIn('CHILD', { status: 'PENDING_CLAIM' })
    const refused = await openStream(pending.cookie)
    expect(refused.status).toBe(403)
    expect(await refused.json()).toEqual({ error: { code: 'ACCOUNT_PENDING' } })

    // Projects, but not the library: the notices of the project files are
    // about data the child cannot read.
    const admin = await harness.signIn('PARENT')
    const child = await harness.signIn('CHILD', {
      guardian: admin.id,
      grants: ['projects.read'],
    })
    const controller = new AbortController()
    const response = await openStream(child.cookie, controller.signal)
    try {
      const stream = frames(response)
      expect(await stream.next()).toBe('retry: 5000')
      const project = (
        await send('POST', '/projects', admin.cookie, {
          title: 'Hidden files',
          description: '',
        })
      ).json<{ id: string }>()
      expect(await stream.nextEvent()).toMatchObject({
        type: 'project.created',
      })
      const stl = Buffer.alloc(134)
      stl.writeUInt32LE(1, 80)
      const file = (
        await harness.app.inject({
          method: 'POST',
          url: '/api/v1/artifacts',
          headers: {
            cookie: admin.cookie,
            origin,
            'content-type': 'application/octet-stream',
            'x-artifact-name': 'hidden.stl',
          },
          payload: stl,
        })
      ).json<{ id: string }>()
      expect(
        (
          await send(
            'PUT',
            `/projects/${project.id}/artifacts/${file.id}`,
            admin.cookie,
          )
        ).statusCode,
      ).toBe(201)
      const second = (
        await send('POST', '/projects', admin.cookie, {
          title: 'Visible',
          description: '',
        })
      ).json<{ id: string }>()
      expect(await stream.nextEvent()).toMatchObject({
        type: 'project.created',
        projectId: second.id,
      })
      // Revoking a privilege the stream opened with ends it.
      await reconfirmAndRevoke(admin.id, child.id)
      expect(await stream.ended()).toBe(true)
    } finally {
      controller.abort()
    }
  })

  it('requires a session', async () => {
    const response = await openStream()
    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({
      error: { code: 'UNAUTHENTICATED' },
    })
  })

  it('notifies a profile of the writes made by another account', async () => {
    const learner = await harness.signIn('CHILD')
    const admin = await harness.signIn('PARENT')
    const controller = new AbortController()
    const response = await openStream(learner.cookie, controller.signal)
    try {
      expect(response.status).toBe(200)
      expect(response.headers.get('content-type')).toBe(
        'text/event-stream; charset=utf-8',
      )
      expect(response.headers.get('cache-control')).toBe(
        'no-cache, no-transform',
      )
      expect(response.headers.get('x-accel-buffering')).toBe('no')
      const stream = frames(response)
      expect(await stream.next()).toBe('retry: 5000')

      const project = (
        await send('POST', '/projects', admin.cookie, {
          title: 'Robot',
          description: '',
        })
      ).json<{ id: string }>()
      expect(await stream.nextEvent()).toEqual({
        type: 'project.created',
        projectId: project.id,
        by: admin.id,
      })

      const tasks = `/projects/${project.id}/tasks`
      const task = (
        await send('POST', tasks, admin.cookie, {
          title: 'Wheels',
          assigneeId: null,
        })
      ).json<{ id: string }>()
      expect(await stream.nextEvent()).toEqual({
        type: 'task.changed',
        projectId: project.id,
        taskId: task.id,
        version: 1,
        by: admin.id,
      })

      const move = (version: number) =>
        send('PATCH', `${tasks}/${task.id}`, admin.cookie, {
          version,
          status: 'IN_PROGRESS',
          assigneeId: null,
        })
      expect((await move(1)).statusCode).toBe(200)
      expect(await stream.nextEvent()).toEqual({
        type: 'task.changed',
        projectId: project.id,
        taskId: task.id,
        version: 2,
        by: admin.id,
      })
      // The rejected update publishes nothing: the next event is the
      // following successful one.
      expect((await move(1)).statusCode).toBe(409)
      expect((await move(2)).statusCode).toBe(200)
      expect(await stream.nextEvent()).toMatchObject({
        type: 'task.changed',
        version: 3,
      })
    } finally {
      controller.abort()
    }
  })

  it('notifies attachments only when the project files change', async () => {
    const learner = await harness.signIn('CHILD')
    const admin = await harness.signIn('PARENT')
    const project = (
      await send('POST', '/projects', admin.cookie, {
        title: 'Rover',
        description: '',
      })
    ).json<{ id: string }>()
    const stl = Buffer.alloc(134)
    stl.writeUInt32LE(1, 80)
    const file = (
      await harness.app.inject({
        method: 'POST',
        url: '/api/v1/artifacts',
        headers: {
          cookie: admin.cookie,
          origin,
          'content-type': 'application/octet-stream',
          'x-artifact-name': 'wheel.stl',
        },
        payload: stl,
      })
    ).json<{ id: string }>()
    const controller = new AbortController()
    const response = await openStream(learner.cookie, controller.signal)
    try {
      const stream = frames(response)
      const item = `/projects/${project.id}/artifacts/${file.id}`
      const changed = {
        type: 'project.artifacts.changed',
        projectId: project.id,
        by: admin.id,
      }

      expect((await send('PUT', item, admin.cookie)).statusCode).toBe(201)
      expect(await stream.nextEvent()).toEqual(changed)
      // Attaching again and detaching twice publish one event only.
      expect((await send('PUT', item, admin.cookie)).statusCode).toBe(200)
      expect((await send('DELETE', item, admin.cookie)).statusCode).toBe(204)
      expect(await stream.nextEvent()).toEqual(changed)
      expect((await send('DELETE', item, admin.cookie)).statusCode).toBe(204)
      await send('POST', '/projects', learner.cookie, {
        title: 'Marker',
        description: '',
      })
      expect(await stream.nextEvent()).toMatchObject({
        type: 'project.created',
        by: learner.id,
      })
    } finally {
      controller.abort()
    }
  })

  it('limits the open streams per account and releases aborted ones', async () => {
    const learner = await harness.signIn('CHILD')
    const controllers = Array.from({ length: 5 }, () => new AbortController())
    try {
      for (const controller of controllers)
        expect(
          (await openStream(learner.cookie, controller.signal)).status,
        ).toBe(200)
      const refused = await openStream(learner.cookie)
      expect(refused.status).toBe(429)
      expect(await refused.json()).toEqual({
        error: { code: 'TOO_MANY_STREAMS' },
      })
      const other = new AbortController()
      expect(
        (await openStream((await harness.signIn('CHILD')).cookie, other.signal))
          .status,
      ).toBe(200)
      other.abort()

      controllers[0]!.abort()
      const replacement = new AbortController()
      controllers.push(replacement)
      await expect
        .poll(async () => {
          const response = await openStream(learner.cookie, replacement.signal)
          if (response.status !== 200) await response.body?.cancel()
          return response.status
        })
        .toBe(200)
    } finally {
      for (const controller of controllers) controller.abort()
    }
  })

  it('ends the stream at the next heartbeat after logout', async () => {
    const learner = await harness.signIn('CHILD')
    const response = await openStream(learner.cookie)
    const stream = frames(response)
    expect(await stream.next()).toBe('retry: 5000')
    expect(await stream.next()).toBe(': ping')

    expect(
      (await send('POST', '/auth/logout', learner.cookie)).statusCode,
    ).toBe(204)

    expect(await stream.ended()).toBe(true)
  })

  it('keeps the stream open when a session check fails', async () => {
    const learner = await harness.signIn('CHILD')
    const response = await openStream(learner.cookie)
    const stream = frames(response)
    expect(await stream.next()).toBe('retry: 5000')
    failingChecks = maxFailedChecks - 1
    await expect.poll(() => failingChecks).toBe(0)

    // The stream still delivers notices, then ends once the session is gone.
    await send('POST', '/projects', learner.cookie, {
      title: 'Still listening',
      description: '',
    })
    expect(await stream.nextEvent()).toMatchObject({
      type: 'project.created',
      by: learner.id,
    })
    await send('POST', '/auth/logout', learner.cookie)
    expect(await stream.ended()).toBe(true)
  })

  it('ends the stream after repeated failed session checks', async () => {
    const learner = await harness.signIn('CHILD')
    const response = await openStream(learner.cookie)
    const stream = frames(response)
    expect(await stream.next()).toBe('retry: 5000')

    failingChecks = maxFailedChecks
    expect(await stream.ended()).toBe(true)
    expect(failingChecks).toBe(0)
  })

  it('cuts the open streams when the server closes', async () => {
    const { started, address } = await start()
    const learner = await started.signIn('CHILD')
    const response = await openStream(learner.cookie, undefined, address)
    const stream = frames(response)
    expect(await stream.next()).toBe('retry: 5000')

    await started.close()

    await expect(stream.ended()).rejects.toThrow('terminated')
  })
})
