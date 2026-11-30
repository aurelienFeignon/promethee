import { z } from 'zod'
import { accountEmailSchema, usernameSchema } from '@promethee/contracts'
import { createDatabase } from '@promethee/database'
import { environment } from '../config.js'

const args = z
  .tuple([usernameSchema, accountEmailSchema])
  .safeParse(process.argv.slice(2))

if (!args.success) {
  process.stderr.write('Usage: pnpm user:set-email username email\n')
  process.exit(1)
}

const database = await createDatabase(environment.DATABASE_URL)
try {
  if (await database.auth.setAccountEmail(...args.data)) {
    process.stdout.write('Account email updated.\n')
  } else {
    process.stderr.write('Account not found.\n')
    process.exitCode = 1
  }
} catch {
  process.stderr.write(
    'Could not update the email. Check the migration and email availability.\n',
  )
  process.exitCode = 1
} finally {
  await database.close()
}
