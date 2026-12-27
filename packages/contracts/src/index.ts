import { z } from 'zod'
import {
  accountStatusSchema,
  birthMonthSchema,
  ownAssistantSchema,
  privilegeCodeSchema,
} from './accounts.js'

export const liveSchema = z.object({ status: z.literal('ok') })
export const readySchema = z.object({ status: z.literal('ready') })
export const infoSchema = z.object({
  name: z.literal('Prométhée'),
  apiVersion: z.literal(1),
  /** The server holds a keyring key: the assistant may run (ADR 0006). */
  aiAvailable: z.boolean().default(false),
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
  'ACCOUNT_PENDING',
  'PRIVILEGE_REQUIRED',
  'PRIVILEGE_BLOCKED',
  'REAUTH_REQUIRED',
  'INVALID_INVITATION',
  'GUARDIAN_REQUIRED',
  'GUARDIAN_LIMIT',
  'IDENTIFIER_TAKEN',
  'FEATURE_UNAVAILABLE',
  'CREDENTIAL_REFUSED',
  'CREDENTIAL_LIMIT',
  'VERIFICATION_UNAVAILABLE',
  'DAILY_LIMIT',
  'TURN_IN_PROGRESS',
  'TURN_STOPPED',
  'CREDENTIAL_MISSING',
  'CONVERSATION_FULL',
  'PARENT_CODE_REQUIRED',
  'PARENT_CODE_INVALID',
  'PARENT_CODE_UNSET',
  'SESSION_CLOSED',
  'BIRTH_REQUIRED',
  'NOTICE_OUTDATED',
  'AUTONOMY_AGE',
  'PROPOSAL_CLOSED',
  'HAZARD_REFUSED',
  'ADULT_REQUIRED',
  'MESH_NOT_MANIFOLD',
  'MESH_OUT_OF_BED',
  'MESH_CHECK_FAILED',
  'MESH_CHECK_BUSY',
  'TEMPLATE_BROWSER_ONLY',
  'UPLOAD_REQUIRED',
  'LIBRARY_REQUIRED',
  'LESSON_REQUIRED',
  'INVENTORY_REQUIRED',
  'TOO_YOUNG',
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

/** Parent and child accounts (ADR 0003); the operator is a flag. */
export const roleSchema = z.enum(['PARENT', 'CHILD'])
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
const signInFields = {
  /** An adult signs in by email, a child by its identifier. */
  email: accountEmailSchema.optional(),
  username: usernameSchema.optional(),
  password: z.string().min(1).max(maxPasswordLength),
}
const oneIdentifier = (value: { email?: string; username?: string }) =>
  (value.email === undefined) !== (value.username === undefined)
export const loginSchema = z.object(signInFields).strict().refine(oneIdentifier)
export const profileSchema = z.object({
  id: z.uuid(),
  username: usernameSchema,
  displayName: z.string(),
  role: roleSchema,
  status: accountStatusSchema,
  /** Operator of the instance, who approves the adults. */
  operator: z.boolean(),
  /** Whole years computed from the birth month; null when it is unknown. */
  age: z.number().int().min(0).nullable(),
  /** Codes usable now: the workshop for an approved adult (ADR 0003). */
  privileges: z.array(privilegeCodeSchema),
  /**
   * A child's assistant (ADR 0006, T5): granted by a parent, with its mode
   * and the child's agreement; null when it is not open to the child.
   */
  assistant: ownAssistantSchema.nullable().optional(),
})

/** Password of a new account, as for the CLI. */
export const newPasswordSchema = z
  .string()
  .min(12)
  .max(maxPasswordLength)
  .regex(/^[^\r\n\0]+$/)
export const displayNameSchema = z.string().trim().min(1).max(64)

/** Public sign-up: an adult by email, a child without email. */
export const signUpSchema = z.discriminatedUnion('role', [
  z
    .object({
      role: z.literal('PARENT'),
      email: accountEmailSchema,
      displayName: displayNameSchema,
      password: newPasswordSchema,
    })
    .strict(),
  z
    .object({
      role: z.literal('CHILD'),
      username: usernameSchema,
      displayName: displayNameSchema,
      password: newPasswordSchema,
      birth: birthMonthSchema,
    })
    .strict(),
])
export type SignUp = z.input<typeof signUpSchema>
/**
 * Answer to an adult's sign-up, alike whether the email was free or not
 * (ADR 0003): no session opens before the operator's approval.
 */
export const signUpRequestSchema = z.object({
  status: z.literal('PENDING_APPROVAL'),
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
export type Role = z.infer<typeof roleSchema>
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

/**
 * Sign-in of a mobile device: the account password and a device name. A
 * child's key is only issued with the password of a linked adult, typed on
 * the device (ADR 0003).
 */
export const deviceSignInSchema = z
  .object({
    ...signInFields,
    deviceName: deviceNameSchema,
    guardian: z
      .object({
        email: accountEmailSchema,
        password: z.string().min(1).max(maxPasswordLength),
      })
      .strict()
      .optional(),
  })
  .strict()
  .refine(oneIdentifier)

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

export * from './accounts.js'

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

export * from './keyring.js'

export * from './agent.js'

export * from './plans.js'

export * from './assistant-notice.js'

export * from './help.js'

export * from './stl-templates.js'

export * from './stl-mesh.js'

export * from './print-slip.js'

export * from './lesson-gate.js'
export * from './circuit.js'
export * from './quiz.js'
export * from './markdown.js'
