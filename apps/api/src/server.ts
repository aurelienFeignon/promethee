import { createDatabase } from '@promethee/database'
import { createApp } from './app.js'
import { environment } from './config.js'
import { readKeyringKey } from './modules/keyring/key-file.js'
import { createSealer } from './modules/keyring/sealing.js'
import { echoModels } from './modules/agent/echo.js'
import { anthropicModels } from './modules/agent/models.js'
import {
  createKeyVerifier,
  stubKeyVerifier,
} from './modules/keyring/verifier.js'

// A keyring file named but refused stops the start; none, no assistant.
const keyringKey = environment.AI_KEYRING_FILE
  ? await readKeyringKey(environment.AI_KEYRING_FILE)
  : null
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
    keyring: {
      repository: database.credentials,
      sealer: keyringKey && createSealer(keyringKey),
      verify:
        environment.PROMETHEE_TEST_KEY_VERIFIER === 'stub'
          ? stubKeyVerifier
          : createKeyVerifier(),
    },
    agent: {
      repository: database.agent,
      plans: database.plans,
      models:
        environment.PROMETHEE_TEST_AGENT_MODEL === 'echo'
          ? echoModels()
          : anthropicModels,
    },
    artifacts: {
      repository: database.artifacts,
      directory: environment.ARTIFACTS_DIR,
    },
    origins: new Set(environment.AUTH_ORIGINS),
  },
  logLevel: environment.LOG_LEVEL,
})

app.addHook('onClose', () => database.close())
if (!keyringKey)
  app.log.info('Assistant disabled: no AI_KEYRING_FILE (ADR 0006)')
if (environment.PROMETHEE_TEST_AGENT_MODEL)
  app.log.warn('Assistant answered by the test stand-in, not the provider')
if (environment.PROMETHEE_TEST_KEY_VERIFIER)
  app.log.warn('Provider keys checked by the test stand-in, not the provider')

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
