import { text } from 'node:stream/consumers'
import { z } from 'zod'
import { roleSchema, accountEmailSchema } from '@promethee/contracts'
import { createDatabase } from '@promethee/database'
import { hashPassword } from '../modules/auth/password.js'
import { parseBirthMonth } from '../modules/auth/age.js'
import { runCli, type ScriptIo } from './cli.js'

const argumentsSchema = z.union([
  z.tuple([roleSchema, accountEmailSchema, z.string().trim().min(1).max(64)]),
  z.tuple([
    z.literal('LEARNER'),
    accountEmailSchema,
    z.string().trim().min(1).max(64),
    z.literal('--born'),
    z.string(),
  ]),
])

/** Creates an account from the CLI arguments and returns the exit code. */
export async function createUser(
  argv: string[],
  io: ScriptIo,
  now = new Date(),
) {
  const args = argumentsSchema.safeParse(argv)
  if (!args.success || io.stdin.isTTY) {
    io.stderr.write(
      'Usage: pnpm user:create ADMIN|LEARNER email "Display name" [--born YYYY-MM] (password on stdin; --born for LEARNER only)\n',
    )
    return 1
  }
  const [role, email, displayName, , born] = args.data
  const birth = born === undefined ? null : parseBirthMonth(born, now)
  if (born !== undefined && !birth) {
    io.stderr.write(
      'Birth month must be a past YYYY-MM giving an age from 3 to 18.\n',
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
  const database = await createDatabase(io.databaseUrl)
  try {
    const passwordHash = await hashPassword(password.data)
    await database.auth.createAccount({
      role,
      email,
      displayName,
      passwordHash,
      birth,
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

await runCli(import.meta, createUser)
