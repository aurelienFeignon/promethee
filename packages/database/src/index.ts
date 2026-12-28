import { mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'
import { PrismaClient } from '../generated/prisma/client.js'
import { createAuthRepository } from './auth.js'
import { createAccountsRepository } from './accounts.js'
import { createCredentialsRepository } from './credentials.js'
import { createAgentRepository } from './agent.js'
import { createPlansRepository } from './plans.js'
export type { PlansRepository, PlannedTask } from './plans.js'
export {
  boardVersion,
  decidedProposalRetentionMs,
  pendingProposalRetentionMs,
} from './plans.js'
export type { AgentRepository } from './agent.js'
export { conversationRetentionMs, usageRetentionMs } from './agent.js'
export type { CredentialsRepository, SealedKey } from './credentials.js'
export type {
  AccountsRepository,
  ClaimResult,
  PrivilegeChangeResult,
} from './accounts.js'
export { journalRetentionMs, pendingRetentionMs } from './accounts.js'
import { serializeWrites } from './serialize-writes.js'
import { createCurriculumRepository } from './curriculum.js'
import { createArtifactsRepository } from './artifacts.js'
export type { ArtifactsRepository } from './artifacts.js'
import { createProjectsRepository } from './projects.js'
import { createInventoryRepository } from './inventory.js'
export type { InventoryRepository } from './inventory.js'
import { createMaterialsRepository } from './materials.js'
export type { MaterialsRepository } from './materials.js'
export type { ProjectsRepository } from './projects.js'
export { courseDigest, figuresByStep } from './curriculum.js'
export type { CourseFigures, CurriculumRepository } from './curriculum.js'
export type { AuthRepository, BirthMonth } from './auth.js'

export async function createDatabase(url: string) {
  const filename = fileURLToPath(url)
  await mkdir(dirname(filename), { recursive: true })
  const client = new PrismaClient({
    adapter: new PrismaBetterSqlite3({ url: filename }),
  })

  try {
    const journal = await client.$queryRawUnsafe<{ journal_mode: string }[]>(
      'PRAGMA journal_mode = WAL',
    )
    await client.$executeRawUnsafe('PRAGMA foreign_keys = ON')
    await client.$queryRawUnsafe('PRAGMA busy_timeout = 5000')
    await client.$executeRawUnsafe('PRAGMA synchronous = FULL')
    const [foreignKeys, timeout, durability] = await Promise.all([
      client.$queryRawUnsafe<{ foreign_keys: bigint }[]>('PRAGMA foreign_keys'),
      client.$queryRawUnsafe<{ timeout: bigint }[]>('PRAGMA busy_timeout'),
      client.$queryRawUnsafe<{ synchronous: bigint }[]>('PRAGMA synchronous'),
    ])
    if (
      journal[0]?.journal_mode !== 'wal' ||
      Number(foreignKeys[0]?.foreign_keys) !== 1 ||
      Number(timeout[0]?.timeout) !== 5000 ||
      Number(durability[0]?.synchronous) !== 2
    ) {
      throw new Error('SQLite settings could not be applied')
    }
  } catch (error) {
    await client.$disconnect()
    throw error
  }

  // One SQLite connection: writes and transactions run one at a time.
  const queued = serializeWrites(client)
  return {
    check: () => queued.installation.count(),
    auth: createAuthRepository(queued),
    accounts: createAccountsRepository(queued),
    curriculum: createCurriculumRepository(queued),
    projects: createProjectsRepository(queued),
    artifacts: createArtifactsRepository(queued),
    inventory: createInventoryRepository(queued),
    materials: createMaterialsRepository(queued),
    credentials: createCredentialsRepository(queued),
    agent: createAgentRepository(queued),
    plans: createPlansRepository(queued),
    close: () => client.$disconnect(),
  }
}
