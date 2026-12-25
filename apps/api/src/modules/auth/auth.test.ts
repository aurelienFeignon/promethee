import { createHash, randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { expect, it } from 'vitest'
import { createHarness } from '../../test/harness'
import { hashPassword } from './password'

it('protects private profiles with an expiring and revocable session, origin checks and rate limits', async () => {
  const origin = 'https://workshop.example'
  const password = 'test-only-password'
  const harness = await createHarness(() => ({}), [origin])
  const { app, database: db } = harness
  const filename = join(harness.folder, 'test.db')
  try {
    const passwordHash = await hashPassword(password)
    const adminAccount = await db.auth.createAccount({
      email: 'admin@example.com',
      displayName: 'Test Admin',
      role: 'PARENT',
      passwordHash,
    })
    expect(adminAccount).toMatchObject({ birthYear: null, birthMonth: null })
    const admin = {
      id: adminAccount.id,
      username: adminAccount.username,
      displayName: 'Test Admin',
      role: 'PARENT',
      status: 'ACTIVE',
      operator: false,
      age: null,
      privileges: expect.arrayContaining(['courses.read', 'profile.photo']),
    }
    const learner = {
      id: randomUUID(),
      username: 'learner',
      displayName: 'Test Learner',
      role: 'CHILD',
      status: 'ACTIVE',
      operator: false,
      age: null,
      privileges: ['profile.photo'],
    }
    // A former learner who kept its email, linked to the adult, who has
    // opened its profile photo to it.
    const sqlite = new DatabaseSync(filename)
    try {
      sqlite
        .prepare(
          'INSERT INTO "User" (id, username, email, displayName, role, status, passwordHash) VALUES (?, ?, ?, ?, ?, ?, ?)',
        )
        .run(
          learner.id,
          learner.username,
          'learner@example.com',
          learner.displayName,
          learner.role,
          learner.status,
          passwordHash,
        )
      sqlite
        .prepare(
          'INSERT INTO "GuardianLink" (id, childId, guardianId, status) VALUES (?, ?, ?, ?)',
        )
        .run(randomUUID(), learner.id, admin.id, 'ACTIVE')
      sqlite
        .prepare(
          'INSERT INTO "PrivilegeGrant" (id, childId, code, mode, grantedAt) VALUES (?, ?, ?, ?, ?)',
        )
        .run(
          randomUUID(),
          learner.id,
          'profile.photo',
          'AUTONOMOUS',
          new Date().toISOString(),
        )
    } finally {
      sqlite.close()
    }
    const attachEmail = (username: string, email: string) =>
      execFileSync('pnpm', ['user:set-email', username, email], {
        cwd: fileURLToPath(new URL('../../../../../', import.meta.url)),
        env: { ...process.env, DATABASE_URL: pathToFileURL(filename).href },
        stdio: 'pipe',
      })
    // A child gets no new email from the CLI (ADR 0003), nor a taken one.
    expect(() => attachEmail('learner', 'other@example.com')).toThrow()
    expect(() => attachEmail(admin.username, 'learner@example.com')).toThrow()
    expect(
      await db.auth.findAccount({ email: 'learner@example.com' }),
    ).toMatchObject({
      id: learner.id,
    })
    // By display name: the adult, then the child linked to it.
    const directory = [admin, learner]

    const login = (email: string, suppliedPassword: string, source = origin) =>
      app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        headers: { origin: source },
        payload: { email, password: suppliedPassword },
      })
    expect(
      (
        await login(
          'learner@example.com',
          password,
          'https://elsewhere.example',
        )
      ).statusCode,
    ).toBe(403)
    expect((await app.inject('/api/v1/me')).statusCode).toBe(401)
    expect((await login('learner', password)).statusCode).toBe(400)
    const missing = await login('missing@example.com', password)
    expect(missing.statusCode).toBe(401)
    expect((await login('learner@example.com', 'incorrect')).json()).toEqual(
      missing.json(),
    )
    const signedIn = await login(' Learner@Example.COM ', password)
    expect(signedIn.statusCode).toBe(200)
    expect(signedIn.json()).toEqual(learner)
    const setCookie = String(signedIn.headers['set-cookie'])
    expect(setCookie).toMatch(
      /HttpOnly; SameSite=Strict; Max-Age=43200; Secure/,
    )
    const learnerCookie = setCookie.split(';')[0]!
    const get = (path: string, cookie: string) =>
      app.inject({ url: '/api/v1/' + path, headers: { cookie } })
    expect((await get('me', learnerCookie)).json()).toEqual(learner)
    expect((await get('users', learnerCookie)).statusCode).toBe(403)
    const signedInAdmin = await login('admin@example.com', password)
    const adminCookie = String(signedInAdmin.headers['set-cookie']).split(
      ';',
    )[0]!
    expect((await get('me', adminCookie)).json()).toEqual(admin)
    expect((await get('users', adminCookie)).json()).toEqual(directory)
    const photoUrl = '/api/v1/me/photo'
    const updatePhoto = (payload: object, source = origin) =>
      app.inject({
        method: 'POST',
        url: photoUrl,
        headers: { origin: source, cookie: learnerCookie },
        payload,
      })
    const photo = Buffer.from([0xff, 0xd8, 0xff, 0x01, 0xff, 0xd9]).toString(
      'base64',
    )
    expect((await app.inject(photoUrl)).statusCode).toBe(401)
    expect((await get('me/photo', learnerCookie)).json()).toEqual({
      image: null,
    })
    expect(
      (await updatePhoto({ image: photo }, 'https://elsewhere.example'))
        .statusCode,
    ).toBe(403)
    expect(
      (await updatePhoto({ image: photo, userId: admin.id })).statusCode,
    ).toBe(400)
    expect(
      (await updatePhoto({ image: Buffer.from('<svg/>').toString('base64') }))
        .statusCode,
    ).toBe(400)
    expect((await updatePhoto({ image: 'A'.repeat(180_000) })).statusCode).toBe(
      413,
    )
    expect((await updatePhoto({ image: photo })).json()).toEqual({
      image: photo,
    })
    const savedPhoto = await get('me/photo', learnerCookie)
    expect(savedPhoto.json()).toEqual({ image: photo })
    expect(savedPhoto.headers['cache-control']).toBe('no-store')
    expect((await get('me/photo', adminCookie)).json()).toEqual({
      image: null,
    })
    expect((await get('users', adminCookie)).json()).toEqual(directory)
    expect((await updatePhoto({ image: null })).json()).toEqual({
      image: null,
    })
    expect((await get('me/photo', learnerCookie)).json()).toEqual({
      image: null,
    })

    const logout = (source: string) =>
      app.inject({
        method: 'POST',
        url: '/api/v1/auth/logout',
        headers: { origin: source, cookie: learnerCookie },
      })
    expect((await logout('https://elsewhere.example')).statusCode).toBe(403)
    expect((await get('me', learnerCookie)).statusCode).toBe(200)
    expect((await logout(origin)).statusCode).toBe(204)
    expect((await get('me', learnerCookie)).statusCode).toBe(401)
    expect((await get('me', adminCookie)).statusCode).toBe(200)
    const expiredToken = 'a'.repeat(64)
    await db.auth.createSession(
      learner.id,
      createHash('sha256').update(expiredToken).digest('hex'),
      new Date(0),
      new Date(),
    )
    expect(
      (await get('me', 'promethee_session=' + expiredToken)).statusCode,
    ).toBe(401)
    for (let index = 0; index < 8; index++)
      expect((await login('learner@example.com', 'incorrect')).statusCode).toBe(
        401,
      )
    const blocked = await login('learner@example.com', password)
    expect(blocked.statusCode).toBe(429)
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0)
  } finally {
    await harness.close()
  }
}, 30_000)
