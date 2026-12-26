import type { AccountsRepository } from '@promethee/database'

type PrintLaunchRecord = Awaited<
  ReturnType<AccountsRepository['printLaunches']>
>[number]

/** A print started, as the journal « who started » shows it (T8). */
export const serializePrintLaunch = (record: PrintLaunchRecord) => ({
  id: record.id,
  filename: record.filename,
  adult: record.adult?.displayName ?? null,
  at: record.createdAt.toISOString(),
})
