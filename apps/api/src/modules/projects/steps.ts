import type { PlanHazard, TaskMode } from '@promethee/contracts'

/**
 * Mode and hazard of a step of a plan, or of a task (ADR 0006, T6),
 * computed by the API from its text, never taken from the model.
 * Deterministic and broad on purpose: a word read too eagerly costs the
 * adult a click, a word missed could leave a child alone with a risky
 * gesture.
 *
 * - A **hazard** refuses the step for good: above 24 V, a wall socket or
 *   the mains, a bare Li-ion cell, a LiPo, chemical etching, machining
 *   (ADR 0006, D7A and D8A), and the gestures the safety rule keeps for
 *   the adult alone (`adult-only`: height, damaged battery, ABS…).
 * - A **gesture with the adult** gives the mode WITH_ADULT: the list of
 *   the child's instructions (`prompts/child.ts`, « Sécurité »), blades
 *   and cutting, holes, power tools and sanding, hammers, lasers, paints
 *   and products, heat, soldering, machines and the printer, fumes,
 *   chargers, button cells, magnets, batteries put together.
 */

/**
 * Lowercase, without accents, apostrophe variants nor invisible
 * characters, hyphens and spaces folded: the one form the workshop
 * compares texts in, for the hazards as for a search by title.
 */
export function folded(text: string) {
  return text
    .replace(/[\u200b-\u200d\u2060\u00ad]/g, '')
    .replace(/[\u2010-\u2015]/g, '-')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/\s+/g, ' ')
}

/** A voltage written above this one is refused: the toy directive's. */
export const maxStepVolts = 24

/** A button cell: a lithium one is no bare Li-ion cell, and needs the adult. */
const buttonCell =
  /\b(?:piles? boutons?|button cells?|coin cells?|cr ?\d{4})(?: (?:au |a |en )?lithium)?\b|\blithium (?:button|coin) cells?\b/g
const lithium = /\blithium\b/

const hazardPatterns: readonly [PlanHazard, RegExp][] = [
  ['lipo', /\bli[- ]?pos?\b|\blithium[- ]?polym/],
  [
    'li-ion',
    /\bli[- ]ions?\b|\bliions?\b|\blithium[- ]?ion\b|\blifepo4?\b|\b(?:18650|21700|14500|26650)\b|\bpower ?bank (?:a |to )?(?:ouvrir|open|demonter)|\bbatteries? (?:du |de |d'un |d'une )?(?:telephone|portable|smartphone|trottinette|drone|ordinateur|laptop|phone)\b/,
  ],
  [
    'mains-voltage',
    new RegExp(
      [
        // A wall socket: never one of USB, a jack, a photo, notes nor « prise
        // en main ».
        String.raw`\bprises?\b(?! (?:usb|jack|de vue|de notes?|en main))`,
        String.raw`\b(?:multi-?prises?|rallonges?|power strips?|extension (?:cords?|leads?)|sockets?|outlets?|wall plugs?)\b`,
        String.raw`\bplug (?:it |the \w+ )?in(?:to)?\b`,
        String.raw`\binto the (?:wall|mains)\b`,
        // « mains » is the hands in French: not after a determiner.
        String.raw`(?<!\b(?:les|des|tes|ses|mes|nos|vos|leurs|aux|deux) )\bmains\b`,
        String.raw`\bcourant alternatif\b|\balternating current\b`,
        // « secteur » alone may be a sector of a circle: see `withAdult`.
        String.raw`\b(?:sur|par|au) (?:le )?secteur\b|\b(?:prise|alimentation|tension|cable|courant|branche(?:r|ment)?) (?:du |de |au |sur le )?secteur\b|\bsecteur 2[23]0\b`,
        String.raw`\b(?:haute tension|high voltage|kv)\b`,
        String.raw`\btension (?:du |de )?reseau\b|\bcourant (?:du )?reseau\b|\b(?:transformateur|transformer) (?:230|220|secteur)\b`,
      ].join('|'),
    ),
  ],
  [
    'chemical-etch',
    /\bperchlorure\b|\bchlorure (?:de fer|ferrique)\b|\bferric chloride\b|\bpersulfate\b|\betch(?:ing|ed|ant)?\b|\bgravure (?:chimique|a l'acide|du cuivre|(?:de |du |d'un |d'une |des |la )?(?:circuit|carte|pcb))|\bgraver (?:le |la |un |une |les |son |sa )?(?:circuit|carte|pcb|cuivre)|\bacide (?:chlorhydrique|nitrique|sulfurique)\b|\b(?:hydrochloric|nitric|sulfuric|sulphuric) acid\b/,
  ],
  [
    'machining',
    /\bfraiseuse\b|\bfraiser\b|\bfraisage\b|\bfraise a (?:bois|metaux)\b|\bmilling\b|\bmachining\b|\bcnc\b|\btour a metaux\b|\blathe\b|\busin(?:age|er)\b/,
  ],
  [
    'adult-only',
    /\b(?:chaises?|tabourets?|chairs?|stools?|monter sur|grimper|climb(?:ing)?|etagere du haut|top shelf|placard du haut)\b|\ben hauteur\b|\bescabeau\b|\bechelle\b|\bladder\b|\bstep ?stool\b|\bhigh shelf\b|\bbatteries? (?:gonflee|chaude|qui sent)|\bswollen batter|\bhot batter|\b(?:abs|asa)\b|\bporter la machine\b|\bcarry the printer\b/,
  ],
]

/** Every voltage written in the text, in volts. */
function voltages(text: string) {
  return [
    ...text.matchAll(
      /(\d+(?:[.,]\d+)?) ?(k?)v(?:olts?|ac|ca|dc|cc|rms)?(?:\b|~)/g,
    ),
  ].map(
    ([, value, kilo]) =>
      Number(value!.replace(',', '.')) * (kilo === 'k' ? 1000 : 1),
  )
}

/** The hazard a step names, or null. */
export function stepHazard(text: string): PlanHazard | null {
  const plain = folded(text)
  for (const [hazard, pattern] of hazardPatterns)
    if (pattern.test(plain)) return hazard
  // A lithium battery, unless every lithium named is a button cell.
  if (lithium.test(plain.replace(buttonCell, ' '))) return 'li-ion'
  if (voltages(plain).some((volts) => volts > maxStepVolts))
    return 'mains-voltage'
  return null
}

/** Gestures done with the adult next to the child, from start to end. */
const withAdult = [
  // Blades, cutting and stripping (wire ends fly towards the eyes).
  /\blames?\b|\bcutters?\b|\bcouteaux?\b|\bscalpels?\b|\bblades?\b|\bknife\b|\bknives\b/,
  /\bpinces? coupantes?\b|\bcoupe-?fils?\b/,
  /\b(?:de)?coup(?:er|e|ez|age)\b|\bcut(?:s|ting)?\b|\bciseaux\b|\bscissors\b|\btrim\b/,
  /\bdenud(?:er|age)\b|\bstrip(?:ping)? (?:the )?wires?\b/,
  // Holes, drills, saws, sanding and power tools.
  /\bperc(?:euse|er|age|ez|e)\b|\btrous?\b|\bholes?\b|\bperfor/,
  /\bvisseuse\b|\bscies?\b|\bscier\b|\bdremel\b|\boutils? electriques?\b|\bdrill(?:s|ing)?\b|\bsaws?\b|\bsawing\b|\bpower tools?\b|\brotary tools?\b/,
  /\bponc(?:er|euse)\b|\bmeuleuse\b|\bsander\b|\bgrinder\b|\bpapier de verre\b|\bsandpaper\b|\bebavur|\bdeburr/,
  /\bmarteau\b|\bhammer\b|\bclous?\b|\bnails?\b|\bagrafeuse\b|\bstaple gun\b/,
  /\blasers?\b|\buv\b|\bultraviolet/,
  // Heat, soldering and glue guns.
  /\bsoud(?:er|ure|ez|e|ons|ant)\b|\betain\b|\bfer a souder\b|\bsolder(?:ing|ed)?\b|\btin\b/,
  /\bpistolets? a colle\b|\bcolle chaude\b|\bglue guns?\b|\bhot glue\b|\bgaines? thermo|\bheat ?shrink\b|\bpistolet a chaleur\b|\bheat guns?\b|\bdecap(?:er|eur)\b/,
  /\bchau(?:d|de|ds|des|ffe|ffer|ffant|ffante|ffage|leur)\b|\bchauffee?s?\b|\bbrul|\bfour\b|\bflammes?\b|\bbriquet\b|\ballumettes?\b|\bhot\b|\bheat(?:ed|ing)?\b|\boven\b|\bflames?\b|\blighter\b|\bburn/,
  /\bbougies?\b|\bcandles?\b|\bcui(?:re|sson)\b|\bbak(?:e|ing)\b|\bmicro-?ondes\b|\bmicrowave\b|\bseche-?cheveux\b|\bhair ?dryer\b|\biron\b|\bfer a repasser\b|°c\b|\bdegres?\b/,
  // Machines, motors, the printer and its nozzle.
  /\bmachines?\b|\bmoteurs?\b|\bmotors?\b|\bimprim(?:e|er|ez|ante|antes|ant)\b|\bimpression\b|\bprint(?:s|er|ers|ing|ed)?\b|\bbuses?\b|\bnozzles?\b|\bplateau\b|\bbed\b/,
  // Fumes, paints and products.
  /\bfumees?\b|\bvapeurs?\b|\bfumes?\b|\bsmoke\b|\bcolles?\b|\bresines?\b|\bsolvants?\b|\bacides?\b|\balcool\b|\bglue\b|\bresins?\b|\bsolvents?\b|\bacids?\b|\bisopropyl|\bproduits? (?:chimiques?|menagers?)\b|\bchemicals?\b|\bsuperglue\b|\bcyanoacrylate/,
  /\bpeintures?\b|\bpaint\b|\bspray\b|\bbombe\b|\baerosol\b|\bvernis\b|\bvarnish\b|\bacetone\b|\bjavel\b|\bbleach\b|\bwhite spirit\b|\bipa\b/,
  // Chargers, button cells, magnets, batteries put together.
  /\bchargeurs?\b|\bchargers?\b|\b(?:re)?charg(?:er|e)\b/,
  new RegExp(buttonCell.source),
  lithium,
  /\baimants?\b|\bmagnets?\b|\bneodym/,
  /\bcourt-?circuits?\b|\bshort[- ]circuits?\b|\bpiles? (?:reliees|ensemble|en serie)\b|\bbatteries?\b|\baccus?\b/,
  /\bl'une contre l'autre\b|\bavec des cles\b|\bpieces? de monnaie\b|\b(?:[2-9]|\d{2,}|deux|trois|quatre|cinq|six|two|three|four|five|six) (?:piles|batteries|cells)\b/,
  // « secteur » alone, the mains or a sector of a circle: the adult says.
  /\bsecteurs?\b/,
]

/** The mode of a step: WITH_ADULT as soon as it names a risky gesture. */
export function stepMode(text: string): TaskMode {
  if (stepHazard(text)) return 'WITH_ADULT'
  const plain = folded(text)
  return withAdult.some((pattern) => pattern.test(plain))
    ? 'WITH_ADULT'
    : 'SOLO'
}

/** The text of a step its mode and hazard are read from. */
export const stepText = (step: {
  title: string
  description?: string | null
  phase?: string | null
}) => [step.title, step.description ?? '', step.phase ?? ''].join('\n')
