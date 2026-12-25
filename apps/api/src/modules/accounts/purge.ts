import type { FastifyInstance } from 'fastify'

/** A repository purged daily; it tells what it removed. */
export interface Purgeable {
  purge: (now: Date) => Promise<Record<string, number>>
}

export const purgeEveryMs = 24 * 60 * 60 * 1000

/**
 * Daily purge of the API: the accounts pending for 30 days with their
 * data, the expired invitations and the journal older than a year
 * (ADR 0003), the conversations of the assistant 30 days after their
 * creation and its usage journal after a year (ADR 0006). Each repository
 * is purged in turn, a failure leaving the others to run. It runs once the
 * application is ready, then every `intervalMs`.
 */
export function startPurge(
  app: FastifyInstance,
  purgeables: readonly Purgeable[],
  intervalMs = purgeEveryMs,
) {
  let timer: NodeJS.Timeout | undefined
  let running: Promise<void> = Promise.resolve()
  const run = () => {
    running = running.then(async () => {
      const now = new Date()
      for (const purgeable of purgeables)
        await purgeable.purge(now).then(
          (counts) => app.log.info({ counts }, 'Purge done'),
          (error: unknown) => app.log.error({ err: error }, 'Purge failed'),
        )
    })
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
