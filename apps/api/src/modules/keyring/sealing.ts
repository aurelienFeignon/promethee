import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { keyringKeyBytes } from './key-file.js'

/** What a sealed key is bound to: its AAD `credentialId|ownerId|provider`. */
export interface SealingContext {
  id: string
  ownerId: string
  provider: string
}

export interface Sealed {
  ciphertext: Uint8Array<ArrayBuffer>
  iv: Uint8Array<ArrayBuffer>
  tag: Uint8Array<ArrayBuffer>
}

const algorithm = 'aes-256-gcm'
const ivBytes = 12
const tagBytes = 16

const aad = ({ id, ownerId, provider }: SealingContext) =>
  Buffer.from(`${id}|${ownerId}|${provider}`, 'utf8')

/** A copy in a buffer of its own, as Prisma stores bytes. */
const own = (bytes: Uint8Array) => new Uint8Array(bytes)

/**
 * AES-256-GCM under the keyring key (ADR 0006), with a random IV of 12
 * bytes at each sealing. A key sealed for a credential, an owner and a
 * provider opens for them only: the AAD binds it.
 */
export function createSealer(keyringKey: Uint8Array) {
  if (keyringKey.length !== keyringKeyBytes)
    throw new Error(`The keyring key must be ${keyringKeyBytes} bytes`)
  const key = Buffer.from(keyringKey)
  return {
    seal(context: SealingContext, secret: string): Sealed {
      const iv = randomBytes(ivBytes)
      const cipher = createCipheriv(algorithm, key, iv, {
        authTagLength: tagBytes,
      })
      cipher.setAAD(aad(context))
      const ciphertext = Buffer.concat([
        cipher.update(secret, 'utf8'),
        cipher.final(),
      ])
      return {
        ciphertext: own(ciphertext),
        iv: own(iv),
        tag: own(cipher.getAuthTag()),
      }
    },
    /** The key in clear; throws when the AAD, the KEK or a byte differs. */
    open(context: SealingContext, { ciphertext, iv, tag }: Sealed): string {
      if (iv.length !== ivBytes || tag.length !== tagBytes)
        throw new Error('Malformed sealed key')
      const decipher = createDecipheriv(algorithm, key, iv, {
        authTagLength: tagBytes,
      })
      decipher.setAAD(aad(context))
      decipher.setAuthTag(tag)
      return Buffer.concat([
        decipher.update(ciphertext),
        decipher.final(),
      ]).toString('utf8')
    },
  }
}

export type Sealer = ReturnType<typeof createSealer>
