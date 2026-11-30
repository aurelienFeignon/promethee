import type { PrismaClient } from '../generated/prisma/client.js'

const profile = {
  id: true,
  username: true,
  displayName: true,
  role: true,
} as const

export function createAuthRepository(client: PrismaClient) {
  return {
    findAccount: (username: string) =>
      client.user.findUnique({
        where: { username },
        select: { ...profile, passwordHash: true },
      }),
    createAccount: (data: {
      username: string
      displayName: string
      passwordHash: string
      role: 'ADMIN' | 'LEARNER'
    }) => client.user.create({ data, select: profile }),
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
