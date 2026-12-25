import { createDatabase } from '@promethee/database'
import { createApp } from './app.js'
import { environment } from './config.js'

const database = await createDatabase(environment.DATABASE_URL)
const app = await createApp({
  checkDatabase: database.check,
  auth: {
    repository: database.auth,
    accounts: database.accounts,
    curriculum: database.curriculum,
    projects: database.projects,
    inventory: database.inventory,
    materials: database.materials,
    artifacts: {
      repository: database.artifacts,
      directory: environment.ARTIFACTS_DIR,
    },
    origins: new Set(environment.AUTH_ORIGINS),
  },
  logLevel: environment.LOG_LEVEL,
})

app.addHook('onClose', () => database.close())

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void app.close().catch((error: unknown) => {
      app.log.error({ err: error }, 'Shutdown failed')
      process.exitCode = 1
    })
  })
}

try {
  await app.listen({ host: environment.API_HOST, port: environment.API_PORT })
} catch (error) {
  app.log.error({ err: error }, 'Startup failed')
  await app.close()
  process.exitCode = 1
}
