/**
 * Text of the joint consent to the child's assistant (ADR 0003, « Consentement
 * conjoint », and ADR 0006, T5): what leaves for Anthropic and for how long,
 * what the assistant does and does not do, and the withdrawal at any time.
 * The parent agrees in its session, the child on its own account; both
 * accords name this version. Changing a single word means a new version,
 * which asks both accords again: `assistantNoticeDigest` locks the text, and
 * its test fails until the version and the digest are changed together.
 */
export const assistantNoticeVersion = 'ai-notice-2026-12-25'

export const assistantNotice = {
  parent: {
    fr: [
      'Ce que ton enfant écrit à l’assistant part chez Anthropic, l’entreprise qui fait fonctionner le modèle Claude, avec ta clé de fournisseur. Les réponses viennent d’Anthropic.',
      'Anthropic garde ces échanges 30 jours. Si un filtre automatique signale un échange, Anthropic peut le garder jusqu’à 2 ans, et les scores de ce filtre jusqu’à 7 ans. Anthropic n’entraîne pas ses modèles sur ces échanges.',
      'Prométhée n’envoie ni le nom, ni l’identifiant, ni l’âge exact de ton enfant : seulement une tranche d’âge. Les adresses e-mail et les numéros de téléphone écrits sont masqués ; le reste du texte part tel quel.',
      'Prométhée garde chaque conversation 30 jours au plus, sans mémoire d’une séance à l’autre. Tu peux la relire depuis « Famille et droits », et ton enfant le sait.',
      'L’assistant pose des questions et donne des indices. Il ne donne pas les réponses des exercices, n’évalue pas ton enfant, ne modifie rien dans l’atelier et ne dit jamais qu’un geste est sûr.',
      'Ton enfant donne aussi son accord, sur son propre compte, avant la première conversation. L’autre parent lié peut retirer ce droit.',
      'Tu peux retirer ce droit à tout moment : la réponse en cours s’arrête aussitôt.',
    ],
    en: [
      'What your child writes to the assistant goes to Anthropic, the company that runs the Claude model, with your provider key. The answers come from Anthropic.',
      'Anthropic keeps these exchanges for 30 days. If an automatic filter flags an exchange, Anthropic may keep it for up to 2 years, and the scores of that filter for up to 7 years. Anthropic does not train its models on these exchanges.',
      'Prométhée sends neither the name, nor the identifier, nor the exact age of your child: only an age range. Email addresses and phone numbers written are masked; the rest of the text goes as it is.',
      'Prométhée keeps each conversation for 30 days at most, with no memory from one session to the next. You can read it again from « Family and rights », and your child knows it.',
      'The assistant asks questions and gives hints. It does not give the answers of the exercises, does not assess your child, changes nothing in the workshop and never says that a gesture is safe.',
      'Your child also gives their agreement, on their own account, before the first conversation. The other linked parent may withdraw this right.',
      'You can withdraw this right at any time: the answer under way stops at once.',
    ],
  },
  child: {
    fr: [
      'Ce que tu écris à l’assistant part chez Anthropic, l’entreprise qui fait marcher ce programme.',
      'Anthropic le garde 30 jours, et jusqu’à 2 ans si un filtre automatique le signale.',
      'L’assistant est un programme, pas une personne. Il peut se tromper.',
      'Il t’aide à réfléchir avec des questions et des indices. Il ne fait pas l’exercice à ta place et ne te donne pas de note.',
      'Ton adulte peut relire tes conversations.',
      'N’écris ni ton nom, ni ton adresse, ni ton école.',
      'Tu peux arrêter quand tu veux, et ton adulte peut fermer l’assistant.',
    ],
    en: [
      'What you write to the assistant goes to Anthropic, the company that runs this program.',
      'Anthropic keeps it for 30 days, and for up to 2 years if an automatic filter flags it.',
      'The assistant is a program, not a person. It can be wrong.',
      'It helps you think with questions and hints. It does not do the exercise for you and gives you no mark.',
      'Your adult can read your conversations again.',
      'Write neither your name, nor your address, nor your school.',
      'You can stop whenever you want, and your adult can close the assistant.',
    ],
  },
} as const

/** SHA-256 of `JSON.stringify(assistantNotice)`, locked with its version. */
export const assistantNoticeDigest =
  'b9ea099925978b0979c5f24b96220be1a3b42fd86644bff7fd00956eaa5726ec'
