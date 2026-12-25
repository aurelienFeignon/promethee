import { randomBytes } from 'node:crypto'
import type { PrismaClient } from '../generated/prisma/client.js'

/**
 * Profile of an account, with what `can()` needs: its status, its ACTIVE
 * guardians and its privileges not revoked. Read again at every request,
 * so a revocation applies to the next one.
 */
export const profile = {
  id: true,
  username: true,
  displayName: true,
  role: true,
  status: true,
  isOperator: true,
  householdId: true,
  birthYear: true,
  birthMonth: true,
  guardians: {
    where: { status: 'ACTIVE' },
    select: { guardianId: true },
  },
  wards: {
    where: { status: 'ACTIVE' },
    select: { childId: true },
  },
  privileges: {
    where: { revokedAt: null },
    select: {
      code: true,
      mode: true,
      grantedById: true,
      // The key and the consents of `ai.chat` (T5); never a secret.
      config: true,
      noticeVersion: true,
      consentAt: true,
      childAssentAt: true,
    },
  },
} as const

/** Birth year and month of a learner; the day is never stored. */
export interface BirthMonth {
  year: number
  month: number
}

/** Maps a birth month to its two columns, which are set or cleared together. */
export function birthColumns(birth: BirthMonth | null) {
  if (
    birth &&
    !(
      Number.isInteger(birth.year) &&
      Number.isInteger(birth.month) &&
      birth.month >= 1 &&
      birth.month <= 12
    )
  )
    throw new RangeError('Invalid birth month')
  return { birthYear: birth?.year ?? null, birthMonth: birth?.month ?? null }
}

const day = 24 * 60 * 60 * 1000
/** A device key unused for this long is refused. */
export const deviceIdleMs = 90 * day
/** Least delay between two records of the last use of a device key. */
const deviceTouchMs = 60 * 60 * 1000

/** A key neither revoked nor idle for 90 days. */
function usableDevice(now: Date) {
  return {
    revokedAt: null,
    lastUsedAt: { gt: new Date(now.getTime() - deviceIdleMs) },
  }
}

const device = {
  id: true,
  name: true,
  createdAt: true,
  lastUsedAt: true,
} as const

export function createAuthRepository(client: PrismaClient) {
  return {
    /** Account of a sign-in: an adult by email, a child by identifier. */
    findAccount: (identifier: { email: string } | { username: string }) =>
      client.user.findUnique({
        where: identifier,
        select: { ...profile, passwordHash: true },
      }),
    /**
     * Creates an account as given, for the tests and the scripts: the
     * sign-up and the CLI go through the accounts repository.
     */
    createAccount: async ({
      birth = null,
      status = 'ACTIVE',
      username = `u-${randomBytes(15).toString('hex')}`,
      ...data
    }: {
      email?: string | null
      username?: string
      displayName: string
      passwordHash: string
      role: 'PARENT' | 'CHILD'
      status?: 'PENDING_APPROVAL' | 'PENDING_CLAIM' | 'ACTIVE'
      isOperator?: boolean
      householdId?: string | null
      birth?: BirthMonth | null
    }) => {
      if (birth && data.role !== 'CHILD')
        throw new RangeError('Only a child has a birth month')
      return client.user.create({
        data: {
          ...data,
          ...birthColumns(birth),
          status,
          username,
          createdAt: new Date(),
        },
        select: profile,
      })
    },
    /** Sets or clears the birth month; only a child may have one. */
    async setBirthMonth(username: string, birth: BirthMonth | null) {
      const data = birthColumns(birth)
      const account = await client.user.findUnique({
        where: { username },
        select: { role: true },
      })
      if (!account) return 'missing' as const
      if (birth && account.role !== 'CHILD') return 'not-child' as const
      await client.user.update({ where: { username }, data })
      return 'updated' as const
    },
    /**
     * Sets the email an adult signs in with. A child has none (ADR 0003):
     * 'child' leaves it untouched.
     */
    async setAccountEmail(username: string, email: string) {
      const result = await client.user.updateMany({
        where: { username, role: { not: 'CHILD' } },
        data: { email },
      })
      if (result.count === 1) return 'updated' as const
      return (await client.user.count({ where: { username } }))
        ? ('child' as const)
        : ('missing' as const)
    },
    listProfiles: () =>
      client.user.findMany({ select: profile, orderBy: { username: 'asc' } }),
    async getProfilePhoto(userId: string) {
      const photo = await client.profilePhoto.findUnique({
        where: { userId },
        select: { image: true },
      })
      return photo?.image ?? null
    },
    async setProfilePhoto(userId: string, image: string | null) {
      if (image === null) {
        await client.profilePhoto.deleteMany({ where: { userId } })
      } else {
        await client.profilePhoto.upsert({
          where: { userId },
          create: { userId, image },
          update: { image },
        })
      }
    },
    async createSession(
      userId: string,
      tokenHash: string,
      expiresAt: Date,
      now: Date,
      previousHash?: string,
    ) {
      await client.$transaction([
        client.session.deleteMany({
          where: {
            OR: [
              { expiresAt: { lte: now } },
              ...(previousHash ? [{ tokenHash: previousHash }] : []),
            ],
          },
        }),
        client.session.create({ data: { userId, tokenHash, expiresAt } }),
      ])
    },
    async findProfile(tokenHash: string, now: Date) {
      const session = await client.session.findUnique({
        where: { tokenHash, expiresAt: { gt: now } },
        select: { user: { select: profile } },
      })
      return session?.user ?? null
    },
    async revokeSession(tokenHash: string) {
      await client.session.deleteMany({ where: { tokenHash } })
    },
    /**
     * Adds a device key unless the account already holds `limit` usable
     * keys. Its revoked and idle keys, refused anyway, are deleted first.
     */
    createDevice: (
      userId: string,
      name: string,
      tokenHash: string,
      now: Date,
      limit: number,
    ) =>
      client.$transaction(async (transaction) => {
        await transaction.deviceToken.deleteMany({
          where: { userId, NOT: usableDevice(now) },
        })
        const usable = await transaction.deviceToken.count({
          where: { userId },
        })
        if (usable >= limit) return null
        return transaction.deviceToken.create({
          data: { userId, name, tokenHash, createdAt: now, lastUsedAt: now },
          select: device,
        })
      }),
    /**
     * Profile and device of a usable key, and records its use at most once
     * an hour. The first use of the replacement of a rotation makes it the
     * key of the device and retires the previous one.
     */
    async findDeviceProfile(tokenHash: string, now: Date) {
      const found = await client.deviceToken.findFirst({
        where: {
          OR: [{ tokenHash }, { pendingTokenHash: tokenHash }],
          ...usableDevice(now),
        },
        select: {
          id: true,
          lastUsedAt: true,
          pendingTokenHash: true,
          user: { select: profile },
        },
      })
      if (!found) return null
      if (found.pendingTokenHash === tokenHash) {
        // Only the pending key is promoted: a use of the current key never
        // clears the replacement of a later rotation.
        const promoted = await client.deviceToken.updateMany({
          where: { id: found.id, pendingTokenHash: tokenHash, revokedAt: null },
          data: { tokenHash, pendingTokenHash: null, lastUsedAt: now },
        })
        // A concurrent request with the same key may have promoted it
        // first: the key is then the device's, and still valid.
        if (
          promoted.count !== 1 &&
          !(await client.deviceToken.count({
            where: { id: found.id, tokenHash, revokedAt: null },
          }))
        )
          return null
      } else if (now.getTime() - found.lastUsedAt.getTime() >= deviceTouchMs)
        await client.deviceToken.updateMany({
          where: { id: found.id, revokedAt: null },
          data: { lastUsedAt: now },
        })
      return { deviceId: found.id, user: found.user }
    },
    listDevices: (userId: string, now: Date) =>
      client.deviceToken.findMany({
        where: { userId, ...usableDevice(now) },
        select: device,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
    /** Revokes a key of the account; false when it has no such active key. */
    async revokeDevice(userId: string, id: string, now: Date) {
      const result = await client.deviceToken.updateMany({
        where: { id, userId, revokedAt: null },
        data: { revokedAt: now, pendingTokenHash: null },
      })
      return result.count === 1
    },
    /**
     * Prepares the replacement of the key `tokenHash` of a device. The key
     * stays valid until the replacement is first used, so a reply lost on
     * the way leaves the device signed in. Null when that key is no longer
     * the device's (revoked, or replaced by a concurrent rotation).
     */
    rotateDevice: (id: string, tokenHash: string, next: string, now: Date) =>
      client.deviceToken
        .update({
          where: { id, tokenHash, ...usableDevice(now) },
          data: { pendingTokenHash: next },
          select: device,
        })
        .catch((error: unknown) => {
          if (
            error instanceof Error &&
            'code' in error &&
            error.code === 'P2025'
          )
            return null
          throw error
        }),
  }
}

export type AuthRepository = ReturnType<typeof createAuthRepository>
