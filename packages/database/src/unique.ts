/** A unique constraint refused the write (Prisma's P2002). */
export function isUniqueViolation(error: unknown) {
  return error instanceof Error && 'code' in error && error.code === 'P2002'
}

/**
 * Runs `write` again once when a unique constraint refused it: two first
 * writes of one key at once, an upsert of each creating the row. The
 * second run finds the row and updates it.
 */
export async function retryOnUniqueViolation<T>(write: () => Promise<T>) {
  try {
    return await write()
  } catch (error) {
    if (!isUniqueViolation(error)) throw error
    return write()
  }
}
