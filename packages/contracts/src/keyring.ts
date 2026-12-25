import { z } from 'zod'

/**
 * Keyring of the provider keys (ADR 0006, T2). OpenAI and Mistral are
 * known for T11, for the adults only, and refused until then.
 */
export const aiProviders = ['ANTHROPIC', 'OPENAI', 'MISTRAL'] as const
export const enabledAiProviders = ['ANTHROPIC'] as const
export const aiProviderSchema = z.enum(aiProviders)
export type AiProvider = z.infer<typeof aiProviderSchema>
export type EnabledAiProvider = (typeof enabledAiProviders)[number]

export const isEnabledAiProvider = (
  provider: AiProvider,
): provider is EnabledAiProvider =>
  (enabledAiProviders as readonly string[]).includes(provider)

/** Keys an adult may hold at once. */
export const maxCredentialsPerAdult = 5
export const maxCredentialLabelLength = 64
export const maxProviderKeyLength = 256

/** A key as typed: printable ASCII without spaces, as an HTTP header. */
export const providerKeySchema = z
  .string()
  .trim()
  .min(20)
  .max(maxProviderKeyLength)
  .regex(/^[\x21-\x7e]+$/)
export const credentialLabelSchema = z
  .string()
  .trim()
  .min(1)
  .max(maxCredentialLabelLength)

export const newCredentialSchema = z
  .object({
    provider: aiProviderSchema,
    label: credentialLabelSchema,
    apiKey: providerKeySchema,
  })
  .strict()
export const credentialReplacementSchema = z
  .object({ label: credentialLabelSchema, apiKey: providerKeySchema })
  .strict()

/** A key as the API shows it: never the key itself, nor a part of it. */
export const providerCredentialSchema = z.object({
  id: z.uuid(),
  provider: aiProviderSchema,
  label: z.string(),
  createdAt: z.iso.datetime(),
  verifiedAt: z.iso.datetime(),
})
export const providerCredentialsSchema = z.array(providerCredentialSchema)

export type NewCredential = z.input<typeof newCredentialSchema>
export type CredentialReplacement = z.input<typeof credentialReplacementSchema>
export type ProviderCredential = z.infer<typeof providerCredentialSchema>
