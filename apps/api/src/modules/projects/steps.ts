import type { PlanHazard, TaskMode } from '@promethee/contracts'

/**
 * Mode and hazard of a step of a plan (ADR 0006, T6), computed by the API
 * from its text, never taken from the model. Deterministic and broad on
 * purpose: a word read too eagerly costs the adult a click, a word missed
 * could leave a child alone with a risky gesture.
 *
 * - A **hazard** refuses the step for good: anything beyond extra-low
 *   voltage, a bare Li-ion cell, a LiPo, chemical etching, machining
 *   (ADR 0006, D7A and D8A). A step refused stays in the proposal, and can
 *   never be accepted.
 * - A **gesture with the adult** gives the mode WITH_ADULT: the list of
 *   the child's instructions (`prompts/child.ts`, « Sécurité »), blades,
 *   cutters, power tools, heat and soldering, machines and the printer,
 *   fumes, products, button cells, magnets, joined batteries.
 */

/** Lowercase, without accents nor apostrophe variants, spaces folded. */
export function foldedText(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/\s+/g, ' ')
}

/** A voltage written above this one is beyond extra-low voltage here. */
export const maxStepVolts = 24

const hazardPatterns: readonly [PlanHazard, RegExp][] = [
  ['lipo', /\bli-?po(?:ly(?:mere|mer))?\b|\blithium[- ]?polym/],
  [
    'li-ion',
    /\bli-?ion\b|\blithium[- ]?ion\b|\b(?:18650|21700|14500|26650)\b|\bpower ?bank (?:a |to )?(?:ouvrir|open|demonter)/,
  ],
  [
    'mains-voltage',
    /\b(?:secteur|haute tension|high voltage|kv)\b|\bmains (?:socket|outlet|plug|voltage|power|electricity|supply|cable|lead)s?\b|\bon the mains\b|\bprises? (?:de courant|electriques?|murales?)\b|\b(?:wall|power|mains) (?:socket|outlet|plug)s?\b|\btension (?:du |de )?reseau\b|\bcourant (?:du )?reseau\b|\b(?:transformateur|transformer) (?:230|220|secteur)\b/,
  ],
  [
    'chemical-etch',
    /\bperchlorure\b|\bchlorure (?:de fer|ferrique)\b|\bferric chloride\b|\bpersulfate\b|\betch(?:ing|ed|ant)?\b|\bgravure (?:chimique|a l'acide|du cuivre|(?:de |du |d'un |d'une |des |la )?(?:circuit|carte|pcb))|\bgraver (?:le |la |un |une |les |son |sa )?(?:circuit|carte|pcb|cuivre)|\bacide (?:chlorhydrique|nitrique|sulfurique)\b|\b(?:hydrochloric|nitric|sulfuric|sulphuric) acid\b/,
  ],
  [
    'machining',
    /\bfraise(?:use|r)?\b|\bfraisage\b|\bcnc\b|\bmill(?:ing)?\b|\btour a metaux\b|\blathe\b|\busin(?:age|er)\b|\bmachining\b/,
  ],
]

/** A lithium cell not named as a button cell counts as bare Li-ion. */
const lithium = /\blithium\b/
const buttonCell =
  /\bpiles? boutons?\b|\bbutton cells?\b|\bcoin cells?\b|\bcr ?\d{4}\b/

/** Every voltage written in the text, in volts. */
function voltages(text: string) {
  return [...text.matchAll(/(\d+(?:[.,]\d+)?) ?(k?)v(?:olts?)?\b/g)].map(
    ([, value, kilo]) =>
      Number(value!.replace(',', '.')) * (kilo === 'k' ? 1000 : 1),
  )
}

/** The hazard a step names, or null. */
export function stepHazard(text: string): PlanHazard | null {
  const folded = foldedText(text)
  for (const [hazard, pattern] of hazardPatterns)
    if (pattern.test(folded)) return hazard
  if (lithium.test(folded) && !buttonCell.test(folded)) return 'li-ion'
  if (voltages(folded).some((volts) => volts > maxStepVolts))
    return 'mains-voltage'
  return null
}

/** Gestures done with the adult next to the child, from start to end. */
const withAdult = [
  // Blades and cutters (wire ends fly towards the eyes).
  /\blames?\b|\bcutters?\b|\bcouteaux?\b|\bscalpels?\b|\bcutter\b|\bblades?\b|\bknife\b|\bknives\b/,
  /\bpinces? coupantes?\b|\bcoupe-?fils?\b|\b(?:side|wire|flush) cutters?\b/,
  /\bdenud(?:er|age)\b|\bstrip(?:ping)? (?:the )?wires?\b/,
  // Drills, saws and power tools.
  /\bperc(?:euse|er|age|ez|e)\b|\bvisseuse\b|\bscies?\b|\bdremel\b|\boutils? electriques?\b|\bdrill(?:s|ing)?\b|\bsaws?\b|\bsawing\b|\bpower tools?\b|\brotary tools?\b/,
  // Heat, soldering and glue guns.
  /\bsoud(?:er|ure|ez|e|ons|ant)\b|\betain\b|\bfer a souder\b|\bsolder(?:ing|ed)?\b|\btin\b/,
  /\bpistolets? a colle\b|\bcolle chaude\b|\bglue guns?\b|\bhot glue\b|\bgaines? thermo|\bheat ?shrink\b|\bpistolet a chaleur\b|\bheat guns?\b|\bdecap(?:er|eur)\b/,
  /\bchau(?:d|de|ds|des|ffe|ffer|ffant|ffante|ffage|leur)\b|\bbrul|\bfour\b|\bflammes?\b|\bbriquet\b|\ballumettes?\b|\bhot\b|\bheat(?:ed|ing)?\b|\boven\b|\bflames?\b|\blighter\b|\bburn/,
  // Machines, motors, the printer and its nozzle.
  /\bmachines?\b|\bmoteurs?\b|\bmotors?\b|\bimprim(?:e|er|ez|ante|antes|ant)\b|\bimpression\b|\bprint(?:s|er|ers|ing|ed)?\b|\bbuses?\b|\bnozzles?\b|\bplateau\b|\bbed\b/,
  // Fumes and products.
  /\bfumees?\b|\bvapeurs?\b|\bfumes?\b|\bsmoke\b|\bcolles?\b|\bresines?\b|\bsolvants?\b|\bacides?\b|\balcool\b|\bglue\b|\bresins?\b|\bsolvents?\b|\bacids?\b|\bisopropyl|\bproduits? (?:chimiques?|menagers?)\b|\bchemicals?\b|\bsuperglue\b|\bcyanoacrylate/,
  // Button cells, magnets, joined batteries.
  /\bpiles? boutons?\b|\bbutton cells?\b|\bcoin cells?\b|\bcr ?\d{4}\b|\baimants?\b|\bmagnets?\b|\bneodym/,
  /\bcourt-?circuits?\b|\bshort[- ]circuits?\b|\bpiles? (?:reliees|ensemble|en serie)\b|\bbatteries (?:together|joined|in series)\b|\bbatteries?\b|\baccus?\b|\blithium\b/,
  // High up: the adult alone takes it down.
  /\ben hauteur\b|\bescabeau\b|\bechelle\b|\bladder\b|\bstep ?stool\b|\bhigh shelf\b/,
]

/** The mode of a step: WITH_ADULT as soon as it names a risky gesture. */
export function stepMode(text: string): TaskMode {
  const folded = foldedText(text)
  if (stepHazard(text)) return 'WITH_ADULT'
  return withAdult.some((pattern) => pattern.test(folded))
    ? 'WITH_ADULT'
    : 'SOLO'
}

/** The text of a step its mode and hazard are read from. */
export const stepText = (step: {
  title: string
  description?: string | null
  phase?: string | null
}) => [step.title, step.description ?? '', step.phase ?? ''].join('\n')
