/**
 * The static help pages beside a child's assistant (ADR 0006, T5), shared
 * by the site and the app so that both give the same numbers in the same
 * order (A7). Their words are in the `assistant` namespace.
 */

/** Static help pages of the signed-in site, outside the navigation. */
export const helpPaths = {
  emergency: '/help/emergency',
  aiAndData: '/help/ai-and-data',
  about: '/help/about',
} as const

/**
 * Free numbers in France, checked on 25/12/2026 (ADR 0006, verification),
 * in the order of A7. The 114 takes texts, the others calls.
 */
export const emergencyNumbers = [
  '18',
  '15',
  '112',
  '114',
  '119',
  '3114',
] as const
export type EmergencyNumber = (typeof emergencyNumbers)[number]

/** The number is reached by a text message, not by a call. */
export const emergencyByText = (number: EmergencyNumber) => number === '114'

/** What to do at once, before calling anyone: keys of the `assistant` namespace. */
export const emergencyConduct = [
  'emergencySmoke',
  'emergencyButtonCell',
  'emergencyBreathing',
  'emergencyBurn',
] as const

/** Sections of « IA et données », in their order. */
export const aiDataSections = [
  'what',
  'sent',
  'kept',
  'consent',
  'limits',
  'law',
] as const
