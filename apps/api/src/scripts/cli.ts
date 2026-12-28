import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { Readable } from 'node:stream'
import type { z } from 'zod'
import { environment } from '../config.js'

export interface Output {
  write(text: string): unknown
}

/** Process streams and settings handed to a CLI script. */
export interface ScriptIo {
  stdin: Readable & { isTTY?: boolean }
  stdout: Output
  stderr: Output
  databaseUrl: string
}

/** A path given relative to the repository root, made absolute. */
export function repoPath(path: string) {
  return resolve(import.meta.dirname, '../../../..', path)
}

/** Reads and validates a JSON file given relative to the repository root. */
export async function readRepoJson<Schema extends z.ZodType>(
  path: string,
  schema: Schema,
): Promise<z.output<Schema>> {
  return schema.parse(JSON.parse(await readFile(repoPath(path), 'utf8')))
}

/**
 * Runs a script when its module is the process entry point. A non-zero
 * returned code ends the process; thrown errors stay uncaught, so Node prints
 * them and exits with code 1.
 */
// The CLI entry point only wires the process streams to the tested function.
/* v8 ignore start */
export async function runCli(
  meta: ImportMeta,
  main: (argv: string[], io: ScriptIo) => Promise<number | void>,
) {
  if (!meta.main) return
  const code = await main(process.argv.slice(2), {
    get stdin() {
      return process.stdin
    },
    stdout: process.stdout,
    stderr: process.stderr,
    databaseUrl: environment.DATABASE_URL,
  })
  if (code) process.exit(code)
}
/* v8 ignore stop */
