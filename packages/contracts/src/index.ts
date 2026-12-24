import { z } from 'zod'

export const liveSchema = z.object({ status: z.literal('ok') })
export const readySchema = z.object({ status: z.literal('ready') })
export const infoSchema = z.object({
  name: z.literal('Prométhée'),
  apiVersion: z.literal(1),
})
export const errorCodeSchema = z.enum([
  'INVALID_REQUEST',
  'INVALID_ARTIFACT',
  'ARTIFACT_TOO_LARGE',
  'ATTACHMENT_LIMIT',
  'CONFLICT',
  'INSUFFICIENT_STOCK',
  'ITEM_IN_USE',
  'MATERIAL_LIMIT',
  'DEVICE_LIMIT',
  'INVALID_CREDENTIALS',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'TOO_MANY_ATTEMPTS',
  'TOO_MANY_STREAMS',
  'NOT_FOUND',
  'DATABASE_UNAVAILABLE',
  'INTERNAL_ERROR',
  'NETWORK_ERROR',
  'INVALID_RESPONSE',
  'ACCESS_REQUIRED',
])
export const errorSchema = z.object({
  error: z.object({
    code: errorCodeSchema,
    params: z
      .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
      .optional(),
  }),
})

export type Info = z.infer<typeof infoSchema>
export type ApiErrorCode = z.infer<typeof errorCodeSchema>
export type ApiErrorBody = z.infer<typeof errorSchema>

export const roleSchema = z.enum(['ADMIN', 'LEARNER'])
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9_-]{2,31}$/)
/** Longest email, password and device name accepted at sign-in. */
export const maxEmailLength = 254
export const maxPasswordLength = 256
export const maxDeviceNameLength = 64
export const accountEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(maxEmailLength)
  .pipe(z.email())
export const loginSchema = z
  .object({
    email: accountEmailSchema,
    password: z.string().min(1).max(maxPasswordLength),
  })
  .strict()
export const profileSchema = z.object({
  id: z.uuid(),
  username: usernameSchema,
  displayName: z.string(),
  role: roleSchema,
  /** Whole years computed from the birth month; null when it is unknown. */
  age: z.number().int().min(0).nullable(),
})
export const maxProfilePhotoBytes = 128 * 1024
export const profilePhotoSchema = z
  .object({
    image: z
      .base64()
      .min(8)
      .max(4 * Math.ceil(maxProfilePhotoBytes / 3))
      .nullable(),
  })
  .strict()

export const profilesSchema = z.array(profileSchema)
export type Login = z.input<typeof loginSchema>
export type Profile = z.infer<typeof profileSchema>

/** Active device keys an account may hold at once. */
export const maxDevicesPerAccount = 20

/** Opaque device key: 32 random bytes in hexadecimal, shown only once. */
export const deviceTokenSchema = z.string().regex(/^[a-f0-9]{64}$/)

export const deviceNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(maxDeviceNameLength)

/** Sign-in of a mobile device: the account password and a device name. */
export const deviceSignInSchema = loginSchema
  .extend({ deviceName: deviceNameSchema })
  .strict()

export const deviceSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
  createdAt: z.iso.datetime(),
  lastUsedAt: z.iso.datetime(),
  /** The device key authenticates the request that lists the devices. */
  current: z.boolean(),
})

export const devicesSchema = z.array(deviceSchema)

/** A new device key; the server keeps only its hash. */
export const deviceKeySchema = z.object({
  device: deviceSchema,
  token: deviceTokenSchema,
})

export const deviceSignInResultSchema = deviceKeySchema.extend({
  profile: profileSchema,
})

export type DeviceSignIn = z.input<typeof deviceSignInSchema>
export type Device = z.infer<typeof deviceSchema>
export type DeviceKey = z.infer<typeof deviceKeySchema>
export type DeviceSignInResult = z.infer<typeof deviceSignInResultSchema>

export * from './curriculum.js'

export * from './projects.js'

export * from './skills.js'

export * from './artifacts.js'

export * from './rewards.js'

export * from './progress.js'

export * from './inventory.js'

export * from './materials.js'

export * from './shared.js'

export * from './tools.js'
