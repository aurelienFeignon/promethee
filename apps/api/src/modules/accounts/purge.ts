import type { FastifyInstance } from 'fastify'
import type { AccountsRepository } from '@promethee/database'

export const purgeEveryMs = 24 * 60 * 60 * 1000

/**
 * Daily purge of the API (ADR 0003): the accounts pending for 30 days with
 * their data, the expired invitations and the journal older than a year.
 * It runs once the application is ready, then every `intervalMs`.
 */
export function startPurge(
  app: FastifyInstance,
  accounts: Pick<AccountsRepository, 'purge'>,
  intervalMs = purgeEveryMs,
) {
  let timer: NodeJS.Timeout | undefined
  let running: Promise<void> = Promise.resolve()
  const run = () => {
    running = running.then(() =>
      accounts.purge(new Date()).then(
        (counts) => app.log.info({ counts }, 'Purge done'),
        (error: unknown) => app.log.error({ err: error }, 'Purge failed'),
      ),
    )
  }
  app.addHook('onReady', async () => {
    run()
    timer = setInterval(run, intervalMs)
    timer.unref()
  })
  // A purge under way ends before the database closes.
  app.addHook('onClose', async () => {
    clearInterval(timer)
    await running
  })
}
