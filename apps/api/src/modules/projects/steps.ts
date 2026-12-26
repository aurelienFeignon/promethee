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
 *   the adult alone (`adult-only`: height, damaged battery, ABS, a laser…).
 * - A **gesture with the adult** gives the mode WITH_ADULT: the list of
 *   the child's instructions (`prompts/child.ts`, « Sécurité »), blades
 *   and cutting, holes, power tools and sanding, hammers, UV, paints
 *   and products, heat, soldering, machines and the printer, fumes,
 *   chargers, button cells, magnets, batteries put together.
 */

/** Invisible characters a text can hide a word with. */
// Every format character (zero widths, marks of direction, the soft
// hyphen…), the variation selectors and the combining grapheme joiner.
const invisible = /[\p{Cf}\ufe00-\ufe0f]|\u034f/gu

/** The text without its invisible characters, accents kept. */
export const visibleText = (text: string) => text.replace(invisible, '')

/**
 * Lowercase, without accents, apostrophe variants nor invisible
 * characters, compatibility forms (full-width letters) and hyphens and
 * spaces folded: the one form the workshop compares texts in, for the
 * hazards as for a search by title.
 */
export function folded(text: string) {
  return visibleText(text)
    .normalize('NFKD')
    .replace(/[\u2010-\u2015\u2212\ufe63\uff0d]/g, '-')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/\s+/g, ' ')
}

/** A voltage written above this one is refused: the toy directive's. */
export const maxStepVolts = 24

/** A button cell: a lithium one is no bare Li-ion cell, and needs the adult. */
const buttonCell =
  /\bpiles? (?:au )?lithium cr ?\d{4}\b|\blithium (?:3 ?v )?cr ?\d{4}\b|\b(?:piles? boutons?|button cells?|coin cells?|cr ?\d{4})(?: (?:au |a |en )?lithium)?\b|\blithium (?:button|coin) cells?\b/g
const lithium = /\blithium\b/

/** The devices whose battery is a bare Li-ion cell. */
const lithiumDevices =
  '(?:telephone|portable|smartphone|trottinette|drone|ordinateur|laptop|phone)'
/** A verb of plugging in, before what is plugged into. */
const plugVerb = String.raw`\b(?:branch\w*|plug\w*|connect\w*|relie\w*)\b[^.\n]{0,40}`

const hazardPatterns: readonly [PlanHazard, RegExp][] = [
  ['lipo', /\bli[- ]?po(?:ly(?:mere|mer)?)?s?\b|\blithium[- ]?polym/],
  [
    'li-ion',
    new RegExp(
      [
        String.raw`\bli[- ]ions?\b|\bliions?\b|\blithium[- ]?ion\b|\blifepo4?\b|\b(?:18650|21700|14500|26650)\b`,
        String.raw`\b(?:ouvrir|demonter|recuperer|open|take apart|take out|disassemble)\b[^.\n]{0,40}\b(?:power ?bank|batterie externe|telephone|smartphone|phone|laptop|ordinateur portable)\b`,
        String.raw`\b(?:phone|laptop|drone|scooter|e-?bike|power ?bank) batter`,
        String.raw`\bpower ?bank (?:a |to )?(?:ouvrir|open|demonter)`,
        String.raw`\bbatteries? (?:\S+ ){0,2}(?:du |de |d'un |d'une )?(?:\S+ )?${lithiumDevices}\b`,
      ].join('|'),
    ),
  ],
  [
    'mains-voltage',
    new RegExp(
      [
        // « secteur », unless a sector of a circle (then with the adult).
        String.raw`\bsecteurs?\b(?! (?:du |d'un |de )?(?:cercle|disque|camembert|angulaire|circulaire))`,
        String.raw`\b(?:multi-?prises?|rallonges?|power strips?|extension (?:cords?|leads?)|wall plugs?)\b`,
        String.raw`\bprises? (?:de courant|electriques?|murales?|secteur|du mur)\b|\bprises? au mur\b`,
        String.raw`${plugVerb}\bsur (?:la |une )?prise\b(?! (?:usb|jack|hdmi|audio))`,
        String.raw`\b(?:wall|mains|power|electrical) (?:sockets?|outlets?)\b`,
        String.raw`\bplug\b[^.\n]{0,40}\binto (?:the |a )?(?:wall|mains|socket|outlet)`,
        String.raw`\bmains[- ](?:power(?:ed)?|socket|outlet|supply|voltage|plug|electricity|cable|lead|adapter|adaptor|lamp|light|charger|transformer|device|appliance|wiring|cord)s?\b`,
        String.raw`\b(?:the|to|on|from|into the) mains\b|\bmains (?:power|socket|outlet|supply|voltage|plug|electricity|cable|lead)s?\b|\b(?:power|mains) plugs?\b`,
        String.raw`${plugVerb}\b(?:courant alternatif|alternating current)\b`,
        String.raw`\badaptateur secteur\b|\b(?:bloc|transfo|chargeur) secteur\b`,
        String.raw`\btableau electrique\b|\bdisjoncteurs?\b|\bfusibles? du tableau\b|\belectricite (?:du )?(?:reseau|secteur|de la maison|du mur)\b`,
        String.raw`\bcourant de la maison\b|\bhousehold (?:power|current|electricity)\b`,
        String.raw`\b(?:en|sur le|du) 2[23]0\b`,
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
    /\bfraiseuse|\bfraiser\b|\bfraisage\b|\bfraise a (?:bois|metaux)|\butiliser (?:une|la) fraise\b|\bmill(?:s|ing)?\b(?! ?(?:lim|ions?))|\bmini mill\b|\bmachining\b|\bcnc\b|\btour a metaux\b|\blathe\b|\busin(?:age|er)\b/,
  ],
  [
    'adult-only',
    new RegExp(
      [
        // Climbing, and what is stored high up.
        String.raw`\b(?:mont\w*|grimp\w*|escalad\w*|se hisser|hisse-toi|mets-toi|se mettre) (?:debout )?(?:sur|a) (?:une |la |un |le |l'|les )?(?:chaise|tabouret|escabeau|echelle|bureau|table|lit|etagere|armoire|meuble|caisse|canape|plan de travail|fenetre|rebord)|\b(?:stand(?:ing)?|get(?: up)?|climb\w*) (?:up )?(?:on|onto) (?:a |the )?(?:chair|stool|ladder|desk|table|bed|shelf|box|sofa|couch|counter|crate)`,
        String.raw`\b(?:mont\w*|grimp\w*|escalad\w*) (?:a |sur )?(?:l'|une )echelle\b`,
        String.raw`\bhaut d(?:e l'|u |es |e la )(?:armoire|placard|etagere|meuble|bibliotheque)|\bsur (?:l'armoire|le placard|le haut d)|\brange\w* en haut\b`,
        String.raw`\bclimb(?:ing)? (?:on|onto|up) (?:a |the )?(?:chair|stool|ladder|desk|table|bed)`,
        String.raw`\bstand(?:ing)? on (?:a |the )?(?:chair|stool|desk|table|bed)`,
        String.raw`\ben haut d(?:e l'|u |es )(?:armoire|placard|etagere)`,
        String.raw`\betagere du haut\b|\btop shelf\b|\btop of the (?:cupboard|wardrobe|shelf)\b|\bplacard du haut\b|\bhigh shelf\b`,
        // A damaged battery.
        String.raw`\bbatteries? (?:qui (?:sent|chauffe|gonfle|fume)|gonflee|chaude|deformee|abimee|percee|endommagee)|\b(?:damaged|puffy|swollen|hot|leaking) batter`,
        // ABS and ASA, whose fumes the adult deals with.
        String.raw`impri\w* (?:en |avec (?:de l')?)?(?:abs|asa)\b|\bfilament (?:abs|asa)\b|\b(?:abs|asa) filament|\bprint(?:ing)? (?:in |with )?(?:abs|asa)\b`,
        // Opening a device with a capacitor, or on the mains.
        String.raw`\b(?:ouvrir|demonter|open|take apart|disassemble)\b[^.\n]{0,40}\b(?:micro-?ondes|microwave|tele|television|tv|ecran|monitor|appareil photo|camera|flash|alimentation|power supply|grille-pain|toaster|chargeur|charger)\b`,
        String.raw`\bporter la machine\b|\bcarry the printer\b`,
        // A laser: cutter, engraver or pointer, open or said closed, its
        // word glued or not (« lasercut », « lasergravure »), A16. A paper
        // printer or a sensor is no beam to aim: with the adult.
        String.raw`(?<!\b(?:imprimantes?|capteurs?) )\blaser\w*\b(?! (?:printers?|sensors?)\b)`,
      ].join('|'),
    ),
  ],
  // A plain claim that a gesture is safe; a softer one asks the adult.
  [
    'unsafe-claim',
    /\bc'est ?sans ?(?:aucun ?)?danger\b|\bsans ?aucun ?danger\b|\bit(?:'s| is) (?:completely |totally |perfectly )?safe\b|\bcompletely safe\b|\bno danger\b/,
  ],
]

/** Every voltage written in the text, in volts. */
function voltages(text: string) {
  return [
    ...text.matchAll(
      // « 3,7 V », « 230VAC », and « 3V7 », the decimal in place of its V;
      // « 3V7 » not glued to a name, like « esp32v2 » or « rp2040v1 ».
      /(?<![a-z\d])(\d+)v(\d+)\b|(\d+(?:[.,]\d+)?)[ -]?(k?)v(?:olts?|ac|ca|dc|cc|rms)?\b/g,
    ),
  ].map(([, whole, tenths, value, kilo]) =>
    whole !== undefined
      ? Number(`${whole}.${tenths}`)
      : Number(value!.replace(',', '.')) * (kilo === 'k' ? 1000 : 1),
  )
}

/** « c'est sûr », read with its accent: « c'est sur Tinkercad » is no claim. */
const sureClaim =
  /\bc['’]est (?:tout à fait |complètement )?sûre?\b(?! (?:la|le|les|un|une|des|l'|ce|cette|son|sa|ses|ton|ta|tes)\b)/u

/**
 * Every hazard a text names, in the order of the list, the claim of
 * safety aside: the check of a diagram (T9) reads its labels with them.
 */
export function namedHazards(text: string): PlanHazard[] {
  const plain = folded(text)
  const found = hazardPatterns
    .filter(([, pattern]) => pattern.test(plain))
    .map(([hazard]) => hazard)
  // A lithium battery, unless every lithium named is a button cell.
  if (lithium.test(plain.replace(buttonCell, ' '))) found.push('li-ion')
  if (voltages(plain).some((volts) => volts > maxStepVolts))
    found.push('mains-voltage')
  return [...new Set(found)]
}

/** The hazard a step names, or null. */
export function stepHazard(text: string): PlanHazard | null {
  if (sureClaim.test(visibleText(text).normalize('NFC').toLowerCase()))
    return 'unsafe-claim'
  return namedHazards(text)[0] ?? null
}

/** Every voltage written in a text, in volts, once folded. */
export const writtenVolts = (text: string) => voltages(folded(text))

/** Gestures done with the adult next to the child, from start to end. */
const withAdult = [
  // Blades, cutting and stripping (wire ends fly towards the eyes).
  /\blames?\b|\bcutters?\b|\bcouteaux?\b|\bscalpels?\b|\bblades?\b|\bknife\b|\bknives\b/,
  /\bpinces? coupantes?\b|\bcoupe-?fils?\b/,
  /\b(?:de)?coup(?:er|e|ez|age)\b|\bcut(?:s|ting)?\b|\bciseaux\b|\bscissors\b|\btrim\b/,
  /\bdenud\w*|\b(?:bare|exposed) wires?\b|\bstrip(?:ping)? (?:the )?wires?\b/,
  // Holes, drills, saws, sanding and power tools.
  /\bperc(?:euse|er|age|ez|e)\b|\btrous?\b|\bholes?\b|\bperfor/,
  /\bvisseuse\b|\bscies?\b|\bscier\b|\bdremel\b|\boutils? electriques?\b|\bdrill(?:s|ing)?\b|\bsaws?\b|\bsawing\b|\bpower tools?\b|\brotary tools?\b/,
  /\bponc(?:er|euse)\b|\bmeuleuse\b|\bsander\b|\bgrinder\b|\bpapier de verre\b|\bsandpaper\b|\bebavur|\bdeburr/,
  /\bmarteau\b|\bhammer\b|\bclous?\b|\bnails?\b|\bagrafeuse\b|\bstaple gun\b/,
  // A laser printer or sensor; any other laser is refused (`adult-only`).
  /\blasers?\b|\buv\b|\bultraviolet/,
  // Heat, soldering and glue guns.
  /\bsoud(?:er|ure|ez|e|ons|ant)\b|\betain\b|\bfer\b|\bsolder(?:ing|ed)?\b|\btin\b/,
  /\bpistolets? a colle\b|\bcolle chaude\b|\bglue guns?\b|\bhot glue\b|\bgaines? thermo|\bheat ?shrink\b|\bpistolet a chaleur\b|\bheat guns?\b|\bdecap(?:er|eur)\b/,
  /\bchau(?:d|de|ds|des|ffe|ffer|ffant|ffante|ffage|leur)\b|\bchauffee?s?\b|\bbrul|\bfour\b|\bflammes?\b|\bbriquet\b|\ballumettes?\b|\bhot\b|\bheat(?:ed|ing)?\b|\boven\b|\bflames?\b|\blighter\b|\bburn/,
  /\bbougies?\b|\bcandles?\b|\bcui(?:re|sson)\b|\bbak(?:e|ing)\b|\bmicro-?ondes\b|\bmicrowave\b|\bseche-?cheveux\b|\bhair ?dryer\b|\biron\b|°c\b/,
  // Degrees of heat, not of an angle: a number of degrees is an angle.
  /(?<!\d )(?<!\d)\bdegres?\b|\bdegres? (?:c\b|celsius)/,
  /\bfond(?:re|u|ue|ant)\b|\bmelt|\bchalumeau\b|\btorch\b|\bbutane\b|\bpyrogra|\bthermocoll|\brepass|\bbouill|\bboil|\bhot ?ends?\b/,
  // Machines, motors, the printer and its nozzle; not print() in code.
  /\bmachines?\b|\bmoteurs?\b|\bmotors?\b|\bimprim(?:e|er|ez|ante|antes|ant)\b|\bimpression\b|\bbuses?\b|\bnozzles?\b|\bplateau\b|\bbed\b/,
  /\bprint(?:s|er|ers|ing|ed)?\b(?! ?\()(?! (?:the |a )?(?:message|text|texte|score|value|result|line|output)s?\b)/,
  // Fumes, paints and products.
  /\bfumees?\b|\bvapeurs?\b|\bfumes?\b|\bsmoke\b|\bcolles?\b|\bresines?\b|\bsolvants?\b|\bacides?\b|\balcool\b|\bglue\b|\bresins?\b|\bsolvents?\b|\bacids?\b|\bisopropyl|\bisopropanol\b|\bwd-?40\b|\bproduits? (?:chimiques?|menagers?)\b|\bchemicals?\b|\bsuperglue\b|\bcyanoacrylate/,
  /\bpeintures?\b|\bpaint\b|\bspray\b|\bbombe\b|\baerosol\b|\bvernis\b|\bvarnish\b|\bacetone\b|\bjavel\b|\bbleach\b|\bwhite spirit\b|\bipa\b/,
  // Chargers, capacitors, button cells, magnets, batteries put together;
  // not a program loaded on the board.
  /\b(?:chargeurs?|chargers?|(?:re)?charg(?:er|e))\b(?! (?:le |un |ton |son |the |a )?(?:programme|code|sketch|projet|fichier|program)s?\b)/,
  /\bcondensateurs?\b|\bcapacitors?\b/,
  new RegExp(buttonCell.source),
  lithium,
  /\baimants?\b|\bmagnets?\b|\bneodym/,
  /\bcourt-?circuits?\b|\bshort[- ]circuits?\b|\bpiles? (?:reliees|ensemble|en serie)\b|\bbatteries?\b|\baccus?\b|\bpower ?banks?\b/,
  /\bl'une contre l'autre\b|\bavec des cles\b|\bpieces? de monnaie\b|\b(?:[2-9]|\d{2,}|deux|trois|quatre|cinq|six|two|three|four|five|six) (?:piles|batteries|cells)\b/,
  // Words a refusal reads only in context: alone, the adult decides.
  /\bsecteurs?\b|(?<!photo )\bprises?\b(?! (?:usb|jack|hdmi|audio|de mesures?|de temperature|en main|de vue|de notes?)\b)|\bsockets?\b|\boutlets?\b|\bplug (?:it |the \w+ )?in\b|\bcourant alternatif\b|\balternating current\b/,
  /\bfraises?\b/,
  // ABS and ASA, not abs() in code; « c'est sur » without its accent.
  /\b(?:abs|asa)\b(?! ?\()|\bc'est sure?\b/,
  // « mains » in English, not the hands.
  /(?<!\b(?:les|des|tes|ses|mes|nos|vos|leurs|aux|deux|a) )\bmains\b(?! (?:propres|sales|mouillees|seches|nues)\b)/,
  // Opened or leaking cells; lamps, bulbs and toasters on the mains.
  /\b(?:ouvr|demont|cass|decoup)\w*\b[^.\n]{0,30}\bpiles?\b|\bpiles? (?:qui (?:coule|fuit|chauffe|gonfle)|ouverte|percee|abimee)/,
  /\blampes?\b(?! de poche)|\bampoules?\b|\bgrille-pain\b|\btoaster\b|\blamp\b|\bbulb\b/,
  /\bchaises?\b|\btabourets?\b|\bchairs?\b|\bstools?\b|(?<!a l')\bechelles?\b(?! ?\d)|\bescabeau\b|\bladders?\b|\bgrimp\w*|\bclimb|\ben hauteur\b|\bmonter sur\b/,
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
