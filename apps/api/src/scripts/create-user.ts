import { text } from 'node:stream/consumers'
import { z } from 'zod'
import { roleSchema, usernameSchema } from '@promethee/contracts'
import { createDatabase } from '@promethee/database'
import { hashPassword } from '../modules/auth/password.js'
import { environment } from '../config.js'

const argumentsSchema = z.tuple([
  roleSchema,
  usernameSchema,
  z.string().trim().min(1).max(64),
])
const args = argumentsSchema.safeParse(process.argv.slice(2))
if (!args.success || process.stdin.isTTY) {
  process.stderr.write(
    'Usage: pnpm user:create ADMIN|LEARNER username "Display name" (password on stdin)\n',
  )
  process.exit(1)
}

const password = z
  .string()
  .min(12)
  .max(256)
  .regex(/^[^\r\n\0]+$/)
  .safeParse(await text(process.stdin))
if (!password.success) {
  process.stderr.write(
    'Password must be 12 to 256 characters with no line break.\n',
  )
  process.exit(1)
}
const [role, username, displayName] = args.data
const database = await createDatabase(environment.DATABASE_URL)
try {
  const passwordHash = await hashPassword(password.data)
  await database.auth.createAccount({
    role,
    username,
    displayName,
    passwordHash,
  })
  process.stdout.write('Account created.\n')
} catch {
  process.stderr.write(
    'Could not create the account. Check the migration and username availability.\n',
  )
  process.exitCode = 1
} finally {
  await database.close()
}
