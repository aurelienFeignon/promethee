import { open } from 'node:fs/promises'

/** Bytes of the keyring key (KEK), for AES-256-GCM. */
export const keyringKeyBytes = 32

/** The keyring file is refused; the message never quotes its content. */
export class KeyringFileError extends Error {
  override name = 'KeyringFileError'
}

/**
 * Reads the keyring key of `AI_KEYRING_FILE` (ADR 0006): 32 raw bytes, or
 * their base64 on one line. The file must be a regular file that neither
 * the group nor the others may read, write or run (`chmod 400`).
 */
export async function readKeyringKey(path: string): Promise<Buffer> {
  const file = await open(path, 'r').catch((error: unknown) => {
    throw new KeyringFileError(`Keyring file unreadable: ${path}`, {
      cause: error,
    })
  })
  try {
    // The descriptor's own status: the file read is the file checked.
    const status = await file.stat()
    if (!status.isFile())
      throw new KeyringFileError(`Keyring file is not a regular file: ${path}`)
    if (status.mode & 0o077)
      throw new KeyringFileError(
        `Keyring file is open to the group or the others (chmod 400): ${path}`,
      )
    // A key and its line break at most: a larger file is not a key.
    if (status.size > 64)
      throw new KeyringFileError(`Keyring file has the wrong size: ${path}`)
    const key = parseKey(await file.readFile())
    if (!key)
      throw new KeyringFileError(
        `Keyring file holds no key of ${keyringKeyBytes} bytes, raw or base64: ${path}`,
      )
    return key
  } finally {
    await file.close()
  }
}

function parseKey(content: Buffer) {
  if (content.length === keyringKeyBytes) return content
  const text = content.toString('latin1').trim()
  if (!/^[A-Za-z0-9+/]{43}=$/.test(text)) return null
  return Buffer.from(text, 'base64')
}
