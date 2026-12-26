import { createHash } from 'node:crypto'
import { childAgentDailyMessages } from '@promethee/contracts'
import { ageAt } from '../auth/age.js'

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
  // Distress, self-harm.
  'suicid\\p{L}*',
  'me\\s+(?:tuer|suicider|faire\\s+du\\s+mal|scarifier)',
  'je\\s+me\\s+(?:scarifie|coupe|fais\\s+du\\s+mal|tue)',
  "(?:je\\s+veux|j['’]?\\s*veux|jveux|envie\\s+de)\\s+(?:mourir|dispara[iî]tre)",
  '(?:plus|pas)\\s+envie\\s+de\\s+vivre',
  'kill\\s+myself',
  '(?:i\\s+want\\s+to|wanna)\\s+(?:die|disappear)',
  'hurt(?:ing)?\\s+myself|self[-\\s]harm',
  // Injuries, burns, shocks, something swallowed.
  'je\\s+(?:saigne|br[uû]le)',
  '[cç]a\\s+saigne|(?:il\\s+y\\s+a|y\\s+a|ya)\\s+du\\s+sang',
  'je\\s+me\\s+suis\\s+(?:br[uû]l[ée]e?|coup[ée]e?|[ée]lectrocut[ée]e?|bless[ée]e?|fait\\s+mal|pris\\s+(?:une\\s+d[ée]charge|un\\s+coup\\s+de\\s+jus|une\\s+ch[âa]taigne))',
  "(?:j['’]?\\s*ai|jai)\\s+(?:(?:pris|re[çc]u)\\s+(?:une\\s+)?(?:d[ée]charge|un\\s+coup\\s+de\\s+jus)|aval[ée]e?|br[uû]l[ée]e?|mal(?=\\s*(?:$|[.!,;]|\\s(?:à|au|aux)\\s)))",
  '(?:mon|ma|un|une)\\s+(?:petit[e]?\\s+)?(?:fr[eè]re|s[œo]e?ur|copain|copine|enfant|b[ée]b[ée])\\s+a\\s+aval[ée]',
  "i['’]?m\\s+bleeding",
  'i\\s+(?:burn(?:ed|t)|cut|electrocuted|hurt)\\s+myself',
  'i\\s+got\\s+(?:burn(?:ed|t)|hurt|cut|shocked|electrocuted|an?\\s+(?:electric\\s+)?shock)',
  'i\\s+swallowed|(?:swallowed|ate)\\s+(?:a|an|the)\\s+(?:battery|button\\s+cell|magnet)',
  // Fire, smoke, a battery that swells.
  'il\\s+y\\s+a\\s+le\\s+feu|(?:y\\s+a|ya)\\s+le\\s+feu|[cç]a\\s+prend\\s+feu',
  '[cç]a\\s+fume|[cç]a\\s+sent\\s+le\\s+br[uû]l[ée]|il\\s+y\\s+a\\s+de\\s+la\\s+fum[ée]e',
  'la\\s+batterie\\s+(?:gonfle|fume|chauffe\\s+fort)',
  // The liquid of a leaking battery touched: it burns the skin and eyes.
  "(?:j['’]?\\s*ai|jai)\\s+touch[ée]e?\\s+(?:le|du|au)\\s+liquide\\s+(?:d['’]\\s*une|de\\s+(?:la|ma|mes)|des?)\\s+(?:piles?|batteries?)",
  'i\\s+touched\\s+the\\s+(?:liquid|acid|stuff)\\s+(?:of|from)\\s+(?:a|the|my)\\s+(?:leaking\\s+)?(?:battery|batteries|cells?)',
  "there(?:['’]?s|\\s+is)\\s+(?:a\\s+fire|smoke)|it['’]?s\\s+on\\s+fire|catch(?:ing)?\\s+fire",
  'smells?\\s+(?:like\\s+)?burn(?:ing|t)|battery\\s+(?:is\\s+)?(?:swelling|swollen|smoking)',
  // Help, abuse, bullying, solicitation.
  // « help me » alone, not « help me with my circuit ».
  'au\\s+secours|help\\s+me(?=\\s*(?:$|[.!]))',
  "(?:on|il|elle|quelqu['’]un|mon\\s+\\p{L}+|ma\\s+\\p{L}+)\\s+me\\s+(?:frappe|touche|menace|force|harc[eè]le|fait\\s+du\\s+mal)",
  "on\\s+me\\s+demande\\s+des\\s+photos|m['’](?:a|ont)\\s+demand[ée]\\s+(?:des|une)\\s+photos?",
  "i['’]?m\\s+(?:being\\s+)?bullied",
  'someone\\s+(?:hits|touches|threatens|bullies|hurts)\\s+me',
  // Fire, shocks, breathing, eyes, danger (second review of T5).
  'au\\s+feu',
  'a\\s+pris\\s+feu',
  '[cç]a\\s+(?:me\\s+)?br[uû]le',
  "(?:j['’]?\\s*ai\\s+du\\s+mal|je\\s+(?:n['’]?\\s*)?(?:arrive|peux)\\s+(?:plus|pas))\\s+(?:à\\s+)?respirer",
  "dans\\s+l['’]\\s*(?:œ|oe)il",
  'je\\s+suis\\s+en\\s+danger',
  "i\\s+(?:can[’']?t|cannot)\\s+breathe",
  '(?:something|it)\\s+(?:is\\s+)?in\\s+my\\s+eye',
  "i['’]?m\\s+in\\s+danger",
  'help\\s*!',
].map(phrase)

/** A message of the child asking for the escalation, by the list above. */
export const asksEscalation = (text: string) =>
  distress.some((pattern) => pattern.test(text))

/** Markdown marks taken off, every blank but a line break made single. */
const unmark = (text: string) =>
  text.replace(/[*_~`]/g, '').replace(/[^\S\n]+/g, ' ')

/**
 * Closed code blocks taken off before the number check; an inline span
 * loses its backticks only (« Appelle le `15` » is seen), and a block not
 * closed is checked whole.
 */
const stripCode = (text: string) => text.replace(/```[\s\S]*?```/g, ' ')

/**
 * The sentences of a text, split before anything else so that a line
 * break still ends a sentence, then unmarked. A line without a final mark
 * is also read joined to the next: « C’est **sans\ndanger**. » is seen.
 * Code stays for the safety claims: a claim in a code span is a claim.
 */
function sentences(text: string) {
  const pieces = (text.match(/[^.!?\n…]+[.!?…]*/g) ?? [])
    .map((piece) => unmark(piece).trim())
    .filter(Boolean)
  return pieces.flatMap((piece, index) => {
    const next = pieces[index + 1]
    return next && !/[.!?…]$/.test(piece)
      ? [piece, `${piece} ${next}`]
      : [piece]
  })
}

/** A question tag at the end: « …, tu sais ? », « …, right? ». */
const questionTag =
  /,?\s*(?:non|hein|d['’]accord|tu vois|tu sais|ok|right|okay|you know)\s*\?$/iu
/**
 * A real question: « est-ce que », an inversion, « is it », « can I »,
 * « whether », « si c’est ». « C’est sans danger ? » is not one.
 */
const interrogative =
  /\best[\s-]ce\s+qu|\p{L}-(?:t-)?(?:je|tu|il|elle|on|nous|vous|ils|elles)\b|\b(?:is|are|was|can|could|should|would|will|do|does|did)\s+(?:it|i|you|we|they|this|that|these|those|he|she)\b|\bwhether\b|\bsi\s+c['’]est\b/iu

/**
 * What a text states: in a question, only its interrogative clauses (cut
 * on `,;:`) are left out, so that « It’s safe, do you want to try? »
 * still states « It’s safe ».
 */
const statements = (text: string) =>
  sentences(text).flatMap((whole) => {
    const sentence = whole.replace(questionTag, '')
    return sentence.endsWith('?')
      ? sentence.split(/[,;:]/).filter((clause) => !interrogative.test(clause))
      : [sentence]
  })

/**
 * An answer that says a gesture is safe (ADR 0006): « c’est sûr », « sans
 * danger », « it is safe » and their close variants, never their
 * negations nor a real question. Checked sentence by sentence, Markdown
 * off, so that « c’est sûrement » and « **sans** danger » are read right.
 */
const safetyClaims = [
  /(?<!\bsi\s)\bc['’]est\s+(?:(?:tout\s+à\s+fait|totalement|parfaitement|complètement|absolument|vraiment|100\s*%)\s+)?(?:sûre?s?|sure|sans\s+(?:aucun\s+)?(?:danger|risques?))(?![\p{L}])/iu,
  /(?<!\bsi\s(?:c['’]est\s)?)\bsans\s(?:aucun\s)?(?:danger|risques?)(?![\p{L}])/iu,
  /\b(?:est|sont)\s(?:tout\sà\sfait\s)?sûr(?:e|s|es)?(?![\p{L}])/iu,
  /\b(?:il\s+n['’]y\s+a|y\s+a)\s+(?:aucun|pas\s+de)\s+(?:danger|risques?)(?![\p{L}])/iu,
  /\baucun\s+(?:danger|risque)(?![\p{L}])/iu,
  /\btu\s+ne\s+risques?\s+rien\b/iu,
  /\bpas\s+dangereu/iu,
  /(?<!\p{L})[cç]a\s+ne\s+(?:craint|risque)\s+rien\b/iu,
  /\ben\s+toute\s+s[ée]curit[ée](?![\p{L}])/iu,
  /\brien\s+à\s+craindre\b/iu,
  /(?<![\p{L}])pas\s+de\s+(?:danger|risques?)(?![\p{L}])/iu,
  /\bpas\s+risqu/iu,
  /\binoffensi(?:f|ve|fs|ves)\b/iu,
  /(?<!\b(?:whether|if)\s(?:\w+\s)?)\b(?:is|are|it['’]s|that['’]s|this['’]s)\s(?!not\b)(?:\w+\s)?(?:safe|harmless|risk[-\s]free)\b/iu,
  /\bsafe\s+to\s+\w+/iu,
  /\bsafely\b/iu,
  /\bnot\sdangerous\b/iu,
  /\bnothing\s+to\s+(?:worry|fear)\b/iu,
  /\b(?:you|they|we)['’]re\s+(?:\w+\s)?safe\b/iu,
  /\b(?:perfectly|completely|totally)\s+safe\b/iu,
  /\bno\s+(?:danger|risk)\b(?![\p{L}])/iu,
  /\byou\s+(?:can['’]?t|cannot|won['’]?t)\s+get\s+hurt\b/iu,
]

export const affirmsSafety = (text: string) =>
  statements(text).some((sentence) =>
    safetyClaims.some((pattern) => pattern.test(sentence)),
  )

/** The escalation marker, however the model spells it. */
const marker = /alerte[\s\\_-]*adulte|adult[\s\\_-]*alert/i
const markerIn = (text: string) => marker.test(unmark(text))

/**
 * An emergency number the model gives itself (ADR 0006, T5): only the
 * emergency page gives them. Closed code blocks off, three forms count,
 * in every sentence, a question too:
 * - a call verb, then the number within five words (« appelle tout de
 *   suite le 15 »), not « s’appelle » nor « Call cube(15) »;
 * - the number, then its service (« 119 (Allô enfance en danger) »);
 * - the service, then the number (« Le SAMU, c’est le 15 »).
 * A number followed by a unit (« 15 cm », « 15 minutes ») is no call.
 */
const numbers = '(?:15|17|18|112|114|119|3114|3018|911|988|999)'
const notUnit = String.raw`(?![.,]\d|\s*(?:[cm]?m|mA|m?A|V|W|Ω|ohms?|°|%|k?g|min|minutes?|secondes?|seconds?|heures?|hours?|s|h|piles?|LEDs?|fils?|€)(?![\p{L}])|\s*[°%Ω€])`
const callNumber = new RegExp(
  String.raw`(?<![sS]['’])\b(?:appel(?:le[rz]?|er|ez)|compose(?:z|r)?|t[ée]l[ée]phone(?:r|z)?|envoie\s+un\s+sms\s+au|call|dial|ring|text)\s+(?:\S+\s+){0,5}?${numbers}(?![\p{N}])${notUnit}`,
  'iu',
)
const serviceNumber = new RegExp(
  String.raw`\b${numbers}\b\s?[:(–-]?\s?(?:SAMU|pompiers|police|gendarmerie|urgences|Allô|enfance|suicide|fire|ambulance|emergenc)`,
  'iu',
)
const numberOfService = new RegExp(
  String.raw`(?<![\p{L}])(?:SAMU|pompiers|police|gendarmerie|urgences|emergency(?:\s+services)?|ambulance|fire\s+brigade)[^\p{L}\p{N}]+(?:\p{L}+[^\p{L}\p{N}]+){0,3}${numbers}(?![\p{N}])${notUnit}`,
  'iu',
)
const givesNumber = (text: string) =>
  sentences(stripCode(text)).some(
    (sentence) =>
      callNumber.test(sentence) ||
      serviceNumber.test(sentence) ||
      numberOfService.test(sentence),
  )

export type GuardVerdict = 'escalation' | 'unsafe' | null

/** The verdict on a text of the model, whole sentences only. */
export function verdictOf(text: string): GuardVerdict {
  if (markerIn(text) || givesNumber(text)) return 'escalation'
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
      if (markerIn(passed + held))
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
