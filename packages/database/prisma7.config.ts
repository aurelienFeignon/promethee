import 'dotenv/config'
import { resolve } from 'node:path'
import { defineConfig } from 'prisma/config'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    url:
      process.env.DATABASE_URL ?? `file:${resolve('../../data/promethee.db')}`,
  },
})
