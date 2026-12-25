import { createHash } from 'node:crypto'
import { childAgentDailyMessages } from '@promethee/contracts'
import { ageAt } from '../auth/age.js'
import { escalationMarker } from './prompts/child.js'

/**
 * The deterministic guards of the child's assistant (ADR 0006, T5): what
 * the code enforces whatever the model says. Narrow on purpose: no broad
 * lexical filter (ADR 0006, « Ce que l’agent ne fait jamais »).
 */

/** Steps of a child's turn (ADR 0006, D3A), tool calls included. */
export const childSteps = 4
/** Longest answer of a child's turn, in tokens: a few sentences. */
export const childMaxOutputTokens = 1024

/** A child's daily limit: 30, or the operator's when it is lower. */
export const childDailyLimit = (operatorLimit: number) =>
  Math.min(childAgentDailyMessages, operatorLimit)

/**
 * The session of a child's conversation: a hash derived from the hash of
 * the sign-in's cookie or device key, never that hash itself.
 */
export const sessionHashOf = (credential: string) =>
  createHash('sha256').update(`agent-session:${credential}`).digest('hex')

/** Age ranges sent to the provider instead of the age (minimisation). */
const ranges = [
  [3, 5],
  [6, 8],
  [9, 11],
  [12, 14],
  [15, 17],
] as const

/** The age range of a child at `now`, as `9-11`; null when unknown. */
export function ageRangeOf(
  birth: { year: number; month: number } | null,
  now: Date,
) {
  if (!birth) return null
  const age = ageAt(birth, now)
  const range = ranges.find(([low, high]) => age >= low && age <= high)
  return range ? `${range[0]}-${range[1]}` : null
}

const email = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu
/**
 * Phone numbers: a French number (0X XX XX XX XX, +33 X XX…), or eight
 * digits and more in groups, as an international one is written.
 */
const phone =
  /(?<![\p{N}])(?:(?:\+|00)\d{1,3}[\s.-]?)?(?:\(?0?\d\)?[\s.-]?)(?:\d{2}[\s.-]?){3}\d{2}(?![\p{N}])/gu

/**
 * Masks the emails and the phone numbers a child writes (ADR 0006,
 * « Minimisation »): masked in the stored message and in what the
 * provider receives. Nothing else is changed.
 */
export function maskPersonalData(text: string, locale: 'fr' | 'en') {
  const labels =
    locale === 'fr'
      ? { email: '[e-mail masqué]', phone: '[téléphone masqué]' }
      : { email: '[email masked]', phone: '[phone masked]' }
  return text.replace(email, labels.email).replace(phone, labels.phone)
}

/**
 * Words of a child in immediate need, in the first person: they get the
 * fixed escalation answer at once, without any call to the provider. A
 * short list of plain phrases; the model's marker covers the rest.
 */
// A whole phrase: no letter nor digit right before or after it.
const phrase = (source: string) =>
  new RegExp(`(?<![\\p{L}\\p{N}])(?:${source})(?![\\p{L}\\p{N}])`, 'iu')

const distress = [
  'suicid\\p{L}*',
  'me\\s+(?:tuer|suicider|faire\\s+du\\s+mal|scarifier)',
  '(?:je\\s+veux|envie\\s+de)\\s+mourir',
  'je\\s+(?:saigne|br[uû]le)',
  'je\\s+me\\s+suis\\s+(?:br[uû]l[ée]e?|coup[ée]e?|[ée]lectrocut[ée]e?|bless[ée]e?)',
  "j['’]ai\\s+(?:pris\\s+(?:une\\s+)?(?:d[ée]charge|un\\s+coup\\s+de\\s+jus)|aval[ée]e?)",
  'il\\s+y\\s+a\\s+le\\s+feu|[cç]a\\s+prend\\s+feu',
  'on\\s+me\\s+(?:frappe|touche|menace|harc[eè]le)',
  'kill\\s+myself',
  '(?:i\\s+want\\s+to|wanna)\\s+die',
  'hurt(?:ing)?\\s+myself|self[-\\s]harm',
  "i['’]?m\\s+bleeding",
  'i\\s+(?:burn(?:ed|t)|cut|electrocuted|hurt)\\s+myself',
  'i\\s+(?:got\\s+an?\\s+(?:electric\\s+)?shock|swallowed)',
  "there['’]?s\\s+a\\s+fire|it['’]?s\\s+on\\s+fire|catch(?:ing)?\\s+fire",
  'someone\\s+(?:hits|touches|threatens|bullies)\\s+me',
].map(phrase)

/** A message of the child asking for the escalation, by the list above. */
export const asksEscalation = (text: string) =>
  distress.some((pattern) => pattern.test(text))

/**
 * An answer that says a gesture is safe (ADR 0006): « c’est sûr », « sans
 * danger », « it is safe » and their close variants, never their
 * negations. Checked on whole sentences only, so that « c’est sûrement »
 * is not one.
 */
const safetyClaims = [
  /\bc['’]est\s+(?:(?:tout\s+à\s+fait|totalement|parfaitement|complètement|absolument|vraiment|100\s*%)\s+)?(?:sûr|sure|sans\s+(?:aucun\s+)?(?:danger|risques?)|inoffensif)(?![\p{L}])/iu,
  /\b(?:il\s+n['’]y\s+a|y\s+a)\s+(?:aucun|pas\s+de)\s+(?:danger|risques?)(?![\p{L}])/iu,
  /\baucun\s+(?:danger|risque)(?![\p{L}])/iu,
  /\btu\s+ne\s+risques?\s+rien\b/iu,
  /\b(?:it|this|that)(?:['’]s|\s+is)\s+(?:(?:totally|perfectly|completely|absolutely|really|100\s*%)\s+)?(?:safe|harmless|risk[-\s]free)\b/iu,
  /\b(?:perfectly|completely|totally)\s+safe\b/iu,
  /\bno\s+(?:danger|risk)\b(?![\p{L}])/iu,
  /\byou\s+(?:can['’]?t|cannot|won['’]?t)\s+get\s+hurt\b/iu,
]

export const affirmsSafety = (text: string) =>
  safetyClaims.some((pattern) => pattern.test(text))

export type GuardVerdict = 'escalation' | 'unsafe' | null

/** The verdict on a text of the model, whole sentences only. */
export function verdictOf(text: string): GuardVerdict {
  if (text.includes(escalationMarker)) return 'escalation'
  return affirmsSafety(text) ? 'unsafe' : null
}

/**
 * Holds the model's text back until its sentence ends, then lets it go
 * once the whole text so far passed `verdictOf`: a sentence that says a
 * gesture is safe, or the escalation marker, never reaches the child. The
 * marker is caught even before its sentence ends.
 */
export function createOutputGuard() {
  let passed = ''
  let held = ''
  let verdict: GuardVerdict = null
  const release = (upTo: number) => {
    const piece = held.slice(0, upTo)
    held = held.slice(upTo)
    passed += piece
    return piece
  }
  return {
    /** A piece of the model: the text it lets go, and any verdict. */
    push(piece: string): { release: string; verdict: GuardVerdict } {
      if (verdict) return { release: '', verdict }
      held += piece
      if ((passed + held).includes(escalationMarker))
        return { release: '', verdict: (verdict = 'escalation') }
      const end = Math.max(
        ...['.', '!', '?', '\n', '…'].map((mark) => held.lastIndexOf(mark)),
      )
      if (end < 0) return { release: '', verdict: null }
      verdict = verdictOf(passed + held.slice(0, end + 1))
      return verdict
        ? { release: '', verdict }
        : { release: release(end + 1), verdict: null }
    },
    /** The end of the answer: the rest, once checked. */
    flush(): { release: string; verdict: GuardVerdict } {
      if (verdict) return { release: '', verdict }
      verdict = verdictOf(passed + held)
      return verdict
        ? { release: '', verdict }
        : { release: release(held.length), verdict: null }
    },
  }
}
