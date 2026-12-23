import { randomBytes } from 'node:crypto'
import type { PrismaClient } from '../generated/prisma/client.js'

const profile = {
  id: true,
  username: true,
  displayName: true,
  role: true,
  birthYear: true,
  birthMonth: true,
} as const

/** Birth year and month of a learner; the day is never stored. */
export interface BirthMonth {
  year: number
  month: number
}

/** Maps a birth month to its two columns, which are set or cleared together. */
function birthColumns(birth: BirthMonth | null) {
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

export function createAuthRepository(client: PrismaClient) {
  return {
    findAccount: (email: string) =>
      client.user.findUnique({
        where: { email },
        select: { ...profile, passwordHash: true },
      }),
    createAccount: async ({
      birth = null,
      ...data
    }: {
      email: string
      displayName: string
      passwordHash: string
      role: 'ADMIN' | 'LEARNER'
      birth?: BirthMonth | null
    }) => {
      if (birth && data.role !== 'LEARNER')
        throw new RangeError('Only a learner has a birth month')
      return client.user.create({
        data: {
          ...data,
          ...birthColumns(birth),
          username: `u-${randomBytes(15).toString('hex')}`,
        },
        select: profile,
      })
    },
    /** Sets or clears the birth month; only a learner may have one. */
    async setBirthMonth(username: string, birth: BirthMonth | null) {
      const data = birthColumns(birth)
      const account = await client.user.findUnique({
        where: { username },
        select: { role: true },
      })
      if (!account) return 'missing' as const
      if (birth && account.role !== 'LEARNER') return 'not-learner' as const
      await client.user.update({ where: { username }, data })
      return 'updated' as const
    },
    async setAccountEmail(username: string, email: string) {
      const result = await client.user.updateMany({
        where: { username },
        data: { email },
      })
      return result.count === 1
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
  }
}

export type AuthRepository = ReturnType<typeof createAuthRepository>
