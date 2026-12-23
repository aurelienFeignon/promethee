import { text } from 'node:stream/consumers'
import type { Readable } from 'node:stream'
import { z } from 'zod'
import { roleSchema, accountEmailSchema } from '@promethee/contracts'
import { createDatabase } from '@promethee/database'
import { hashPassword } from '../modules/auth/password.js'
import { environment } from '../config.js'

const argumentsSchema = z.tuple([
  roleSchema,
  accountEmailSchema,
  z.string().trim().min(1).max(64),
])

interface Output {
  write(text: string): unknown
}

/** Creates an account from the CLI arguments and returns the exit code. */
export async function createUser(
  argv: string[],
  io: {
    stdin: Readable & { isTTY?: boolean }
    stdout: Output
    stderr: Output
    databaseUrl: string
  },
) {
  const args = argumentsSchema.safeParse(argv)
  if (!args.success || io.stdin.isTTY) {
    io.stderr.write(
      'Usage: pnpm user:create ADMIN|LEARNER email "Display name" (password on stdin)\n',
    )
    return 1
  }

  const password = z
    .string()
    .min(12)
    .max(256)
    .regex(/^[^\r\n\0]+$/)
    .safeParse(await text(io.stdin))
  if (!password.success) {
    io.stderr.write(
      'Password must be 12 to 256 characters with no line break.\n',
    )
    return 1
  }
  const [role, email, displayName] = args.data
  const database = await createDatabase(io.databaseUrl)
  try {
    const passwordHash = await hashPassword(password.data)
    await database.auth.createAccount({
      role,
      email,
      displayName,
      passwordHash,
    })
    io.stdout.write('Account created.\n')
    return 0
  } catch {
    io.stderr.write(
      'Could not create the account. Check the migration and email availability.\n',
    )
    return 1
  } finally {
    await database.close()
  }
}

// The CLI entry point only wires the process streams to the tested function.
/* v8 ignore next */
if (import.meta.main) {
  const code = await createUser(process.argv.slice(2), {
    stdin: process.stdin,
    stdout: process.stdout,
    stderr: process.stderr,
    databaseUrl: environment.DATABASE_URL,
  })
  if (code) process.exit(code)
}
