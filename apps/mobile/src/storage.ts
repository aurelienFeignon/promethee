import * as SecureStore from 'expo-secure-store'
import { deviceTokenSchema } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import type { Locale } from '@promethee/i18n'

/**
 * Secrets of the app in the Android Keystore (Keychain on iOS) through
 * expo-secure-store, never in plain storage. Only this device reads them.
 */
const options: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
}

const keys = {
  access: 'promethee.access',
  device: 'promethee.device',
  language: 'promethee.language',
  theme: 'promethee.theme',
} as const

/** Colour scheme chosen in the app, as the site's theme preference. */
export const themeModes = ['light', 'dark', 'system'] as const
export type ThemeMode = (typeof themeModes)[number]

/** Cloudflare Access token; null when Access keeps it in an HttpOnly cookie. */
export interface AccessPass {
  token: string | null
  expiresAt: number | null
}

export interface DeviceCredentials {
  id: string
  token: string
  /** Epoch milliseconds of the key, for its rotation. */
  issuedAt: number
}

export interface StoredState {
  access: AccessPass | null
  device: DeviceCredentials | null
  language: Locale | null
  theme: ThemeMode
}

function parse<T>(value: string | null, check: (data: T) => boolean) {
  if (value === null) return null
  try {
    const data = JSON.parse(value) as T
    return typeof data === 'object' && data !== null && check(data)
      ? data
      : null
  } catch {
    return null
  }
}

export async function loadState(): Promise<StoredState> {
  const [access, device, language, theme] = await Promise.all(
    Object.values(keys).map((key) => SecureStore.getItemAsync(key, options)),
  )
  return {
    access: parse<AccessPass>(
      access ?? null,
      (pass) => pass.token === null || typeof pass.token === 'string',
    ),
    device: parse<DeviceCredentials>(
      device ?? null,
      (key) =>
        typeof key.id === 'string' &&
        deviceTokenSchema.safeParse(key.token).success &&
        typeof key.issuedAt === 'number',
    ),
    language: language ? resolveLocale(language) : null,
    theme: themeModes.find((mode) => mode === theme) ?? 'system',
  }
}

function save(key: string, value: unknown) {
  return value === null
    ? SecureStore.deleteItemAsync(key, options)
    : SecureStore.setItemAsync(
        key,
        typeof value === 'string' ? value : JSON.stringify(value),
        options,
      )
}

/** Key of the offline cache (ADR 0005), with the account it belongs to. */
export interface CacheKey {
  /** 32 random bytes, in hexadecimal. */
  key: string
  /** Account whose reads it seals. */
  owner: string
  /** Device key it was made under: another one opens nothing. */
  device: string
}

const cacheKeyName = 'promethee.cache'

export async function loadCacheKey() {
  return parse<CacheKey>(
    await SecureStore.getItemAsync(cacheKeyName, options),
    (record) =>
      typeof record.key === 'string' &&
      /^[0-9a-f]{64}$/.test(record.key) &&
      typeof record.owner === 'string' &&
      typeof record.device === 'string',
  )
}

export const saveCacheKey = (record: CacheKey | null) =>
  save(cacheKeyName, record)

/** Identifier of the device key stored, read alone; null when none. */
export async function loadDeviceId() {
  return (
    parse<DeviceCredentials>(
      await SecureStore.getItemAsync(keys.device, options),
      (key) => typeof key.id === 'string',
    )?.id ?? null
  )
}

export const saveAccess = (pass: AccessPass | null) => save(keys.access, pass)
export const saveDevice = (device: DeviceCredentials | null) =>
  save(keys.device, device)
export const saveLanguage = (language: Locale) => save(keys.language, language)
export const saveTheme = (theme: ThemeMode) => save(keys.theme, theme)
