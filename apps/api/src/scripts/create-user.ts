import { randomUUID } from 'node:crypto'
import { text } from 'node:stream/consumers'
import { z } from 'zod'
import {
  accountEmailSchema,
  displayNameSchema,
  newPasswordSchema,
  usernameSchema,
  workshopPrivilegeCodes,
} from '@promethee/contracts'
import { createDatabase } from '@promethee/database'
import { hashPassword } from '../modules/auth/password.js'
import {
  invalidBirthMonthMessage,
  parseBirthMonth,
} from '../modules/auth/age.js'
import { runCli, type ScriptIo } from './cli.js'

const usage =
  'Usage: pnpm user:create PARENT email "Display name" [--operator] | CHILD username "Display name" --guardian email [--born YYYY-MM] [--grant all] (password on stdin)\n'

const argumentsSchema = z.union([
  z.tuple([
    z.literal('PARENT'),
    accountEmailSchema,
    displayNameSchema,
    z.literal('--operator').optional(),
  ]),
  z
    .tuple([z.literal('CHILD'), usernameSchema, displayNameSchema])
    .rest(z.string()),
])

/** Options of a child: `--guardian` is required, the others optional. */
const childOptionsSchema = z
  .object({
    '--guardian': accountEmailSchema,
    '--born': z.string().optional(),
    '--grant': z.literal('all').optional(),
  })
  .strict()

function childOptions(rest: string[]) {
  if (rest.length % 2) return null
  const entries = Array.from({ length: rest.length / 2 }, (_, index) => [
    rest[2 * index]!,
    rest[2 * index + 1]!,
  ])
  if (new Set(entries.map(([name]) => name)).size !== entries.length)
    return null
  const options = childOptionsSchema.safeParse(Object.fromEntries(entries))
  return options.success ? options.data : null
}

/**
 * Household of the first operator: the one of the accounts migrated
 * without any ADMIN, so their children may be linked to it, or a new one
 * on an empty base. Several households would need a choice: refused.
 */
async function firstHousehold(
  accounts: Awaited<ReturnType<typeof createDatabase>>['accounts'],
) {
  const households = await accounts.listHouseholds()
  if (households.length > 1)
    return 'Several households exist: the operator cannot choose one.\n'
  return { householdId: households[0] ?? randomUUID() }
}

/**
 * Creates an approved account from the CLI and returns the exit code: the
 * operator (`--operator`, once), an adult of its household, or a child
 * linked to an approved adult. `--grant all` opens every workshop privilege
 * to the child in AUTONOMOUS mode, as the migration does for a former
 * learner; without it the child holds none (ADR 0003).
 */
export async function createUser(
  argv: string[],
  io: ScriptIo,
  now = new Date(),
) {
  const args = argumentsSchema.safeParse(argv)
  const options =
    args.success && args.data[0] === 'CHILD'
      ? childOptions(args.data.slice(3) as string[])
      : undefined
  if (!args.success || options === null || io.stdin.isTTY) {
    io.stderr.write(usage)
    return 1
  }
  const born = options?.['--born']
  const birth = born === undefined ? null : parseBirthMonth(born, now)
  if (born !== undefined && !birth) {
    io.stderr.write(invalidBirthMonthMessage)
    return 1
  }

  const password = newPasswordSchema.safeParse(await text(io.stdin))
  if (!password.success) {
    io.stderr.write(
      'Password must be 12 to 256 characters with no line break.\n',
    )
    return 1
  }
  const database = await createDatabase(io.databaseUrl)
  try {
    const [role, identifier, displayName, operatorFlag] = args.data
    const operator = await database.accounts.findOperator()
    const parent =
      role === 'PARENT'
        ? operatorFlag
          ? operator
            ? 'An operator already exists. Transfer the flag with pnpm user:set-operator.\n'
            : await firstHousehold(database.accounts)
          : (operator ?? 'Create the operator first with --operator.\n')
        : await database.accounts.findAdult(options!['--guardian'])
    if (typeof parent === 'string' || !parent?.householdId) {
      io.stderr.write(
        typeof parent === 'string'
          ? parent
          : 'The guardian must be an approved adult.\n',
      )
      return 1
    }
    const fields = {
      displayName,
      passwordHash: await hashPassword(password.data),
      householdId: parent.householdId,
    }
    const created = await database.accounts.createActive(
      role === 'PARENT'
        ? { role, email: identifier, operator: Boolean(operatorFlag) }
        : {
            role,
            username: identifier,
            guardianId: (parent as { id: string }).id,
            birth,
            grants: options?.['--grant'] ? workshopPrivilegeCodes : [],
          },
      fields,
      now,
    )
    if (!created) {
      io.stderr.write(
        'Could not create the account. Check the email or username availability.\n',
      )
      return 1
    }
    io.stdout.write('Account created.\n')
    return 0
  } catch {
    io.stderr.write('Could not create the account. Check the migration.\n')
    return 1
  } finally {
    await database.close()
  }
}

await runCli(import.meta, createUser)
