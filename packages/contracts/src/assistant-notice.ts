/**
 * Text of the joint consent to the child's assistant (ADR 0003, « Consentement
 * conjoint », and ADR 0006, T5): what leaves for Anthropic and for how long,
 * what the assistant does and does not do, and the withdrawal at any time.
 * The parent agrees in its session, the child on its own account; both
 * accords name this version. Changing a single word means a new version,
 * which asks both accords again: `assistantNoticeDigest` locks the text, and
 * its test fails until the version and the digest are changed together.
 */
export const assistantNoticeVersion = 'ai-notice-2026-12-25.3'

export const assistantNotice = {
  parent: {
    fr: [
      'Ce qui part chez Anthropic, l’entreprise qui fait fonctionner le modèle Claude, avec ta clé de fournisseur : ce que ton enfant écrit, l’historique de la séance, et ce que l’assistant lit dans l’atelier quand tu lui en donnes le droit (les leçons, l’inventaire avec ses notes, les projets avec leurs descriptions). Les réponses viennent d’Anthropic.',
      'Anthropic efface ces échanges dans les 30 jours, sauf obligation légale ou si le titulaire de la clé a accepté de partager ses données avec Anthropic. Si Anthropic signale un échange comme contraire à ses règles d’usage, elle peut le garder jusqu’à 2 ans, et les scores de ce signalement jusqu’à 7 ans. Sans cet accord, Anthropic n’entraîne pas ses modèles sur ces échanges.',
      'Prométhée n’envoie ni le nom, ni l’identifiant, ni l’âge exact de ton enfant : seulement une tranche d’âge. Les adresses e-mail et les numéros de téléphone écrits sont masqués ; le reste du texte part tel quel.',
      'Prométhée efface chaque conversation après environ 30 jours, sans mémoire d’une séance à l’autre. Une sauvegarde de l’atelier peut en garder une copie plus longtemps. Toi et les autres parents liés à ton enfant pouvez la relire et la supprimer depuis « Famille et droits », et ton enfant le sait.',
      'L’assistant pose des questions et donne des indices. Il ne donne pas les réponses des exercices, n’évalue pas ton enfant et ne modifie rien dans l’atelier. Il a pour consigne de ne jamais dire qu’un geste est sûr. Un filtre remplace les phrases de ce genre qu’il reconnaît par un renvoi vers l’adulte, mais il peut en laisser passer. Il peut se tromper.',
      'Si ton enfant parle de détresse, de blessure, de feu ou de violence, l’assistant ne répond pas lui-même : il lui dit d’aller voir son adulte, donne le 119, et la séance s’arrête. Une question de prudence peut aussi l’arrêter. Prométhée ne t’envoie pas d’alerte : relis les conversations régulièrement.',
      'Ton enfant donne aussi son accord, sur son propre compte, avant la première conversation. L’autre parent lié peut retirer ce droit.',
      'Tu peux retirer ce droit à tout moment : la réponse en cours s’arrête aussitôt.',
    ],
    en: [
      'What goes to Anthropic, the company that runs the Claude model, with your provider key: what your child writes, the history of the session, and what the assistant reads in the workshop when you give it the right (the lessons, the inventory with its notes, the projects with their descriptions). The answers come from Anthropic.',
      'Anthropic deletes these exchanges within 30 days, unless the law requires otherwise or the key holder agreed to share their data with Anthropic. If Anthropic flags an exchange as against its usage policy, it may keep it for up to 2 years, and the scores of that flag for up to 7 years. Without that agreement, Anthropic does not train its models on these exchanges.',
      'Prométhée sends neither the name, nor the identifier, nor the exact age of your child: only an age range. Email addresses and phone numbers written are masked; the rest of the text goes as it is.',
      'Prométhée deletes each conversation after about 30 days, with no memory from one session to the next. A backup of the workshop may keep a copy longer. You and the other parents linked to your child can read it again and delete it from « Family and rights », and your child knows it.',
      'The assistant asks questions and gives hints. It does not give the answers of the exercises, does not assess your child and changes nothing in the workshop. It is told never to say that a gesture is safe. A filter replaces the sentences of that kind it recognises with a referral to the adult, but it may miss some. It can be wrong.',
      'If your child speaks of distress, injury, fire or violence, the assistant does not answer itself: it tells them to go and see their adult, gives 119, and the session stops. A safety question may stop it too. Prométhée sends you no alert: read the conversations regularly.',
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
      'Les parents de ton compte peuvent relire tes conversations.',
      'N’écris ni ton nom, ni ton adresse, ni ton école, ni ta ville, ni ton numéro de téléphone, ni ton pseudo.',
      'Si tu ne vas pas bien, si tu es blessé ou si quelqu’un te fait du mal, même ton adulte, n’attends pas l’assistant : va voir un adulte de confiance, appelle le 119 ou ouvre la page Urgences, toujours là.',
      'Tu peux arrêter quand tu veux, et ton adulte peut fermer l’assistant.',
    ],
    en: [
      'What you write to the assistant goes to Anthropic, the company that runs this program.',
      'Anthropic deletes it within 30 days. If Anthropic finds that a message is against its usage rules, it may keep it for up to 2 years.',
      'The assistant is a program, not a person. It can be wrong.',
      'It helps you think with questions and hints. It does not do the exercise for you and gives you no mark.',
      'The parents on your account can read your conversations.',
      'Write neither your name, nor your address, nor your school, nor your town, nor your phone number, nor your nickname.',
      'If you are not okay, if you are hurt or if someone hurts you, even your adult, do not wait for the assistant: go and see an adult you trust, call 119 or open the Emergency page, always there.',
      'You can stop whenever you want, and your adult can close the assistant.',
    ],
  },
} as const

/** SHA-256 of `JSON.stringify(assistantNotice)`, locked with its version. */
export const assistantNoticeDigest =
  'deaa915620785d656e33bf8dc87424c406fa7f1f3db11c3ac766bc182b41db01'
