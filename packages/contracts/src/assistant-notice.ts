/**
 * Text of the joint consent to the child's assistant (ADR 0003, « Consentement
 * conjoint », and ADR 0006, T5): what leaves for Anthropic and for how long,
 * what the assistant does and does not do, and the withdrawal at any time.
 * The parent agrees in its session, the child on its own account; both
 * accords name this version. Changing a single word means a new version,
 * which asks both accords again: `assistantNoticeDigest` locks the text, and
 * its test fails until the version and the digest are changed together.
 */
export const assistantNoticeVersion = 'ai-notice-2026-12-25.2'

export const assistantNotice = {
  parent: {
    fr: [
      'Ce qui part chez Anthropic, l’entreprise qui fait fonctionner le modèle Claude, avec ta clé de fournisseur : ce que ton enfant écrit, l’historique de la séance, et ce que l’assistant lit dans l’atelier quand tu lui en donnes le droit (les leçons, l’inventaire avec ses notes, les projets avec leurs descriptions). Les réponses viennent d’Anthropic.',
      'Anthropic efface ces échanges dans les 30 jours, sauf obligation légale ou si le titulaire de la clé a accepté de partager ses données avec Anthropic. Si Anthropic signale un échange comme contraire à ses règles d’usage, elle peut le garder jusqu’à 2 ans, et les scores de ce signalement jusqu’à 7 ans. Sans cet accord, Anthropic n’entraîne pas ses modèles sur ces échanges.',
      'Prométhée n’envoie ni le nom, ni l’identifiant, ni l’âge exact de ton enfant : seulement une tranche d’âge. Les adresses e-mail et les numéros de téléphone écrits sont masqués ; le reste du texte part tel quel.',
      'Prométhée efface chaque conversation après environ 30 jours, sans mémoire d’une séance à l’autre. Une sauvegarde de l’atelier peut en garder une copie plus longtemps. Toi et l’autre parent lié à ton enfant pouvez la relire et la supprimer depuis « Famille et droits », et ton enfant le sait.',
      'L’assistant pose des questions et donne des indices. Il ne donne pas les réponses des exercices, n’évalue pas ton enfant et ne modifie rien dans l’atelier. Il a pour consigne de ne jamais dire qu’un geste est sûr ; une phrase de ce genre est remplacée par un renvoi vers l’adulte. Il peut se tromper.',
      'Ton enfant donne aussi son accord, sur son propre compte, avant la première conversation. L’autre parent lié peut retirer ce droit.',
      'Tu peux retirer ce droit à tout moment : la réponse en cours s’arrête aussitôt.',
    ],
    en: [
      'What goes to Anthropic, the company that runs the Claude model, with your provider key: what your child writes, the history of the session, and what the assistant reads in the workshop when you give it the right (the lessons, the inventory with its notes, the projects with their descriptions). The answers come from Anthropic.',
      'Anthropic deletes these exchanges within 30 days, unless the law requires otherwise or the key holder agreed to share their data with Anthropic. If Anthropic flags an exchange as against its usage policy, it may keep it for up to 2 years, and the scores of that flag for up to 7 years. Without that agreement, Anthropic does not train its models on these exchanges.',
      'Prométhée sends neither the name, nor the identifier, nor the exact age of your child: only an age range. Email addresses and phone numbers written are masked; the rest of the text goes as it is.',
      'Prométhée deletes each conversation after about 30 days, with no memory from one session to the next. A backup of the workshop may keep a copy longer. You and the other parent linked to your child can read it again and delete it from « Family and rights », and your child knows it.',
      'The assistant asks questions and gives hints. It does not give the answers of the exercises, does not assess your child and changes nothing in the workshop. It is told never to say that a gesture is safe; a sentence of that kind is replaced by a referral to the adult. It can be wrong.',
      'Your child also gives their agreement, on their own account, before the first conversation. The other linked parent may withdraw this right.',
      'You can withdraw this right at any time: the answer under way stops at once.',
    ],
  },
  child: {
    fr: [
      'Ce que tu écris à l’assistant part chez Anthropic, l’entreprise qui fait marcher ce programme.',
      'Anthropic l’efface dans les 30 jours. Si Anthropic trouve qu’un message est contraire à ses règles d’usage, elle peut le garder jusqu’à 2 ans.',
      'L’assistant est un programme, pas une personne. Il peut se tromper.',
      'Il t’aide à réfléchir avec des questions et des indices. Il ne fait pas l’exercice à ta place et ne te donne pas de note.',
      'Tes parents liés à ton compte peuvent relire tes conversations.',
      'N’écris ni ton nom, ni ton adresse, ni ton école, ni ta ville, ni ton numéro, ni ton pseudo.',
      'Si tu ne vas pas bien ou si quelqu’un te fait du mal, l’assistant te dira d’aller voir ton adulte, et le bouton Urgences est toujours là.',
      'Tu peux arrêter quand tu veux, et ton adulte peut fermer l’assistant.',
    ],
    en: [
      'What you write to the assistant goes to Anthropic, the company that runs this program.',
      'Anthropic deletes it within 30 days. If Anthropic finds that a message is against its usage rules, it may keep it for up to 2 years.',
      'The assistant is a program, not a person. It can be wrong.',
      'It helps you think with questions and hints. It does not do the exercise for you and gives you no mark.',
      'Your parents linked to your account can read your conversations again.',
      'Write neither your name, nor your address, nor your school, nor your town, nor your number, nor your nickname.',
      'If you are not okay or if someone hurts you, the assistant will tell you to go and see your adult, and the Emergency button is always there.',
      'You can stop whenever you want, and your adult can close the assistant.',
    ],
  },
} as const

/** SHA-256 of `JSON.stringify(assistantNotice)`, locked with its version. */
export const assistantNoticeDigest =
  'eafce6d358415ec033d82258789c9965f9b2185a966b088088c4c2ed90c9d93a'
