# ADR 0006 — Assistant IA de l’atelier

Statut : **Acceptée (25/12/2026)** par Aurélien (orientations du 25/12 et ligne `D1A D2A D3A D4A D5A D6A D7A D8A`). Le numéro 0005 est réservé à l’ADR du hors-ligne mobile, sur une autre branche. Ce document n’est pas un avis juridique.

Notes de travail, hors dépôt, qui fondent cette décision sans en faire partie :

- `~/.cache/promethee-autonome/ia-agent/synthese.md` ;
- les études `1-agent-byok-gardefous.md`, `2-cao-stl-impression.md` et `3-electronique-projets.md` du même dossier, et leurs vérifications `1-verification.md`, `2-verification.md` et `3-verification.md`, qui priment sur les études ;
- `~/.cache/promethee-autonome/decisions-aurelien.md`, sections du 25/12.

## Contexte

La phase 9 prévoyait une « aide pédagogique ciblée ». La piste proposée le 24/12 (`adr-proposees/0005-assistant-ia.md`, hors dépôt, jamais acceptée) gardait l’enfant à l’écart du modèle : indices pré-rédigés, IA réservée à l’adulte, clé dans un secret d’environnement. Le 25/12, Aurélien a choisi un autre cap :

- un agent conversationnel intégré à l’outil, que l’enfant utilise quand son parent lui en ouvre le privilège ;
- un fournisseur et une clé par compte, l’enfant utilisant la clé de son parent ;
- des outils STL, inventaire, plans, impression et électronique, pour faire progresser l’enfant sans faire à sa place.

Le modèle de comptes et de privilèges qui le rend possible est décrit dans l’ADR 0003 amendée. Le VPS est aussi la production : 2 vCPU, environ 2 Gio de RAM libres, sans GPU.

## Décision

Un **compagnon d’atelier** dans la leçon, le projet et la bibliothèque, sur le site et sur Android. Il pose des questions, donne des indices gradués et s’appuie sur de vrais outils. Tout ce qu’il produit est une **proposition** : l’enfant choisit et règle, l’adulte confirme ce qui engage le stock ou la sécurité, et reste seul juge des acquis.

La piste du 24/12 est remplacée. Deux de ses éléments sont gardés :

- les **indices pré-rédigés** et relus restent le repli quand le privilège est fermé, le plafond atteint ou le fournisseur indisponible ;
- l’**assistant de l’adulte** est la première étape du déploiement (T3 et T4), avant toute ouverture à l’enfant (T5).

Conversation d’une séance, sans mémoire entre séances. Clés chiffrées en base. La phase garde son nom, « 9 · Assistant IA ».

## Architecture

- **Service `agent`**, indépendant de Fastify (`convention.md`). La route ne fait qu’adapter son itérateur au flux HTTP. Il enchaîne :
  1. une garde : `can()`, statut du compte, plafonds ;
  2. des filtres d’entrée ;
  3. la boucle bornée ;
  4. des filtres de sortie ;
  5. l’enregistrement du message, du journal et du coût.
- **AI SDK** côté serveur seulement, avec une **instance explicite** par clé (`createAnthropic({ apiKey })`). Aucun modèle n’est désigné par une chaîne, ce qui passerait par la passerelle Vercel. `config.ts` **refuse de démarrer** si `AI_GATEWAY_API_KEY` ou `VERCEL_OIDC_TOKEN` est défini.
- **Boucle** : `streamText` avec `stopWhen: isStepCount(n)` explicite, puisque la valeur par défaut est d’une seule étape. On prend 4 étapes pour l’enfant et 6 pour l’adulte. S’y ajoutent `maxOutputTokens`, un délai total de 60 s par tour et un `AbortSignal`.
- **Outils** déclarés par `tool()` avec un `inputSchema` Zod et revalidés avant exécution. Le registre est **filtré par `can()` avant l’appel au modèle**, puis chaque exécution repasse par `can()`, qui répond 403. Un outil appelle **le même service que la route REST**, avec le profil de l’appelant. Une écriture n’a lieu qu’à l’acceptation d’une `AgentProposal`, et ce sont les arguments enregistrés qui s’exécutent.
- **Flux SSE par requête** : `POST /api/v1/agent/conversations/:id/messages` répond en `text/event-stream` et se ferme en fin de tour. Ce flux est distinct du bus de l’ADR 0002 (voir son amendement).
  - On garde `X-Accel-Buffering: no` et un commentaire toutes les 25 s. Un seul tour est en cours par conversation.
  - Le message est enregistré par morceaux. Après une coupure, y compris l’expiration du jeton Access, le client relit la conversation par REST.
  - Un bouton « Arrêter » interrompt le tour chez le fournisseur.
  - Le site lit le flux par `fetch`, l’app par `expo/fetch`, avec `cf-access-token` et `Bearer` (ADR 0004).
- **Données** : `AgentConversation`, `AgentMessage` et `AgentProposal`, introduites avec les tranches qui les utilisent.

### Coffre de clés

- Une ligne `ProviderCredential` par clé, toujours possédée par un adulte validé. L’enfant n’a **aucun écran de clé** : `ai.chat` porte dans `config` le `credentialId` de son parent et le modèle.
- **AES-256-GCM direct**, avec un IV aléatoire de 12 octets et l’AAD `credentialId|ownerId|provider`. Une enveloppe DEK/KEK n’apporterait rien de plus pour un foyer.
- **KEK** de 32 octets dans un fichier `chmod 400` désigné par `AI_KEYRING_FILE`, hors base, hors Git et hors image, sauvegardé à part (procédure dans `README.md` en T2). Sans KEK, l’assistant est désactivé et le reste de l’atelier fonctionne.
- La clé est vérifiée à l’enregistrement et **jamais renvoyée** : on la remplace ou on la supprime. Les journaux Fastify rédigent `apiKey`, `authorization` et `x-api-key`, et un test vérifie qu’aucune clé n’y apparaît.
- La clé disparaît avec le compte de l’adulte. Son retrait coupe `ai.chat` chez l’enfant.
- Limite assumée : la KEK est sur le même hôte que la base. Elle protège d’une fuite du fichier SQLite ou d’une sauvegarde, pas d’une compromission du VPS.

### Fournisseurs, plafonds et rétention (D3A)

| Compte | Fournisseurs                                                                                                  | Plafonds                                                                                    |
| ------ | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Enfant | **Anthropic seul**, Haiku 5.5 par défaut. OpenAI le jour où une ZDR serait accordée, par un nouvel amendement | Limite mensuelle du workspace Anthropic dédié (plafond dur), 30 messages par jour, 4 étapes |
| Adulte | Anthropic dès T3. OpenAI et Mistral en T11, sans aucune donnée d’enfant                                       | Limite mensuelle du workspace, plafond quotidien fixé par l’exploitant, 6 étapes            |

- **Gemini est exclu de toute l’instance** : ses conditions visent toute application « likely to be accessed by individuals under the age of 18 ».
- Mistral interdit les données d’un enfant de moins de 13 ans, même avec ZDR. OpenAI exige une ZDR préalable pour un enfant de cet âge.
- **Pas de candidature ZDR** au MVP. **Pas de modèle local** sur ce VPS : `qwen3:4b` pèse 2,5 Go pour environ 2,2 Gio disponibles.
- Un fournisseur non autorisé n’apparaît jamais dans les choix d’un compte enfant.
- L’écran d’ajout de clé conseille de créer un workspace dédié avec une limite mensuelle.
- Coût estimé : environ 0,0014 USD par tour de 4 étapes sur Haiku 5.5 et 0,026 USD sur Sonnet 5.6, soit environ 0,04 USD par jour au plafond de l’enfant [calcul, sans les écritures de cache].

| Donnée                                     | Durée                                                                                                                  |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Conversations (Prométhée)                  | Une séance, sans mémoire. Purge quotidienne à 30 jours, plus tôt sur demande, toujours à la suppression du compte      |
| Journal des privilèges et des propositions | Un an, sans texte de conversation                                                                                      |
| Chez Anthropic, sans ZDR                   | 30 jours, jusqu’à 2 ans si un filtre signale l’échange, scores jusqu’à 7 ans. Pas d’entraînement sur le contenu client |
| Cache hors ligne du mobile                 | Les conversations en sont exclues                                                                                      |

## Ce que l’agent ne fait jamais

Ces règles sont codées en dur. Aucun privilège ne les ouvre.

- **Il n’évalue pas les acquis** (AI Act, annexe III, point 3(b), « including when those outcomes are used to steer the learning process »). Aucun outil n’écrit dans la progression, les compétences, les validations, les permis ou les badges. Il ne propose pas de niveau et ne réordonne pas le parcours. Le palier de compétence attesté par l’adulte n’est lu que pour doser les indices.
- **Il ne consomme pas le stock** : aucun outil de consommation, d’ajustement ou de suppression.
- **Il ne passe pas de commande** : aucun paiement, aucune API de fabricant. Les liens d’achat sont des liens de recherche sur une liste blanche de domaines, montrés au parent seulement.
- **Il n’agit pas sur le matériel** : aucun outil ne démarre une impression ou ne met un appareil sous tension. Température et arrêt relèvent du micrologiciel de l’imprimante, jamais d’une sortie du modèle.
- **Il ne dit jamais « c’est sûr »**. Les consignes publiées de l’étape sont toujours injectées dans le contexte. Une sortie qui affirme une sécurité est détectée de façon déterministe et remplacée par le renvoi vers l’adulte. Aucun filtre lexical large n’est ajouté.
- **Il n’exécute sur le serveur aucun code issu du dialogue** : ni `.scad`, ni SKiDL, ni tscircuit, ni Python. `circuit.check` lit des données JSON.
- **Il ne prend pas de persona** (AI Act, art. 5(1)(a) et (b)). Pas de prénom ni d’avatar humain, pas de relance après la dernière réponse, pas de jauge « presque fini », pas de flatterie. Une pause est proposée en fin de leçon.

S’y ajoutent :

- **Transparence** (AI Act, art. 50(1)) : « Tu parles à un programme, pas à une personne. Il peut se tromper. Ton adulte peut relire cette conversation », en tête de chaque conversation.
- **Minimisation** :
  - ni prénom, ni identifiant, ni âge exact (la tranche seulement), ni photo, ni fichier brut ;
  - seuls les e-mails et les téléphones sont masqués ;
  - consigne visible : « N’écris ni ton nom, ni ton adresse, ni ton école ».
- **Injection** : les contenus non fiables (notes d’inventaire, titres, noms de fichiers) n’entrent que dans des résultats d’outils, encodés en JSON avec leur source.
- **Escalade** : en cas de détresse, de danger immédiat ou de premiers secours, une réponse fixe, « Va voir ton adulte maintenant », renvoie à la page d’urgence statique et au 15.
- **Compte en attente ou sans privilège** : aucun appel au fournisseur, aucun outil, aucune donnée envoyée.

## Exigences d’Anthropic pour les mineurs

D’après l’article d’Anthropic du 16/03/2026 sur les organisations qui servent des mineurs et l’Usage Policy du 8/12/2026 :

- **Obligatoire** : respecter le droit de la protection de l’enfance et des données **et le déclarer publiquement**, par une page « IA et données » dans l’app ; **dire qu’il s’agit d’une IA**.
- **Recommandé, et appliqué** :
  - vérification de l’âge, par la revendication de l’adulte ;
  - modération et filtrage ;
  - suivi et signalement, par le journal ;
  - ressources éducatives, par une leçon « Parler à un programme ».
- **Prompt de sécurité enfant** : Anthropic peut le fournir. Il est demandé et placé en tête s’il arrive, sans être tenu pour infaillible.
- Anthropic peut auditer et suspendre, et le titulaire de la clé répond de son usage. L’API est ouverte aux « individuals and hobbyists » : le parent peut être titulaire.
- **Matériel** : les exigences de l’AUP visent des sorties exécutées par du matériel sans approbation humaine. L’agent n’a aucune prise sur le matériel.

## Fabrication et électronique

- **3D (D5A)** : d’abord trois à cinq gabarits `.scad` relus, dont l’enfant règle les paramètres dans des bornes prévues pour l’âge. Ensuite, selon le palier de compétence, l’agent écrit un `.scad` exécuté dans le navigateur, et l’enfant en modifie une ligne qui lui est expliquée. Au palier Maîtrise, l’agent ne fait plus que valider.
  - OpenSCAD 2026.11-RC1, build officiel `web` (3,0 Mio compressé), **figé, auto-hébergé** et exécuté dans un **Web Worker** du site. Il sera revalidé à la sortie de la version finale.
  - Un formulaire MUI est généré depuis les paramètres du gabarit, et l’aperçu three.js existant est réutilisé.
  - Le Playground n’est pas intégré. Les sources et l’avis de licence d’OpenSCAD figurent dans « À propos ».
  - **Rien dans l’app** : Hermes n’exécute pas WebAssembly.
- **Validation** : `manifold-3d` 4.0.0, côté client puis côté API en Node, avec un `try/catch` sur `ManifoldError` et un `delete()` systématique.
  - Deux contrôles sont bloquants : maillage manifold et plateau de 256 × 256 × 256 mm. On garde la limite de 5 Mio (ADR 0004).
  - Parois, surplombs et assise sont des points à regarder dans OrcaSlicer, jamais un verdict vert.
- **Impression (D6A)** : clé USB par défaut, en FAT32, taille maximale à confirmer dans la notice de la CC2.
  - L’enfant tranche dans OrcaSlicer, sur le PC de la maison, et peut envoyer depuis Orca par le réseau local. L’adulte lance l’impression sur l’écran de la machine.
  - Si un envoi par le réseau arrive un jour dans Prométhée, il se limitera à `PUT /upload`, sans `start_print`.
  - L’imprimante est placée sur un réseau invités isolé, caméra coupée : c’est un geste d’Aurélien. Le code d’accès de la CC2 n’est jamais présenté comme une protection de l’envoi.
- **Électronique (D7A)** : très basse tension seulement (piles AA ou AAA, coupleur limité, USB 5 V).
  - `circuit.check` est une fonction TypeScript déterministe sur une netlist JSON validée par Zod.
  - Le code refuse le 230 V, le Li-ion nu, la LiPo et la gravure chimique. Le refus vient du code, pas du modèle.
  - CircuitJS et MakeCode tournent côté client (site officiel ou application hors ligne, pas `pxt serve`). Une carte se fabrique par Push for KiCad depuis le poste de l’adulte.
  - **Aucune EDA sur le VPS la première année**.
  - Message affiché : « L’outil a vérifié le schéma, pas ton montage ».
- **Soudure (D8A)** :
  - toute tâche « souder » porte le mode « Avec un adulte à côté » et renvoie à la leçon de soudure ;
  - l’âge conseillé de 11 ans figure dans le contenu, et le parent tranche ;
  - étain sans plomb uniquement, fer régulé sur support, lunettes, aération contre les fumées de colophane ;
  - une famille de danger **`chemical-etch`** entre dans l’énumération fermée (ADR 0003) avant toute leçon qui en parle : gravure et fraisage sont refusés à l’enfant ;
  - pas de conception KiCad en autonomie avant environ 12 ans, mais un kit soudé sur PCB reste possible.

## Intégration dans l’interface

- **Pas de sixième destination** (`design.md`). Une action « Demander à l’assistant » ouvre un **panneau contextuel** dans la leçon, le projet et la bibliothèque : un tiroir à droite au large, plein écran sous 1024 px et sur l’app.
- L’adulte gère ses clés dans « Assistant et clés », sous « Mon compte ». La saisie d’une clé reste sur le site.
- La carte « À valider » réunit les propositions en attente (ADR 0003).
- **Maquette Stitch à demander** avant T3, avec le GO d’Aurélien puisque Stitch est en lecture seule, puis alignement par `stitch-designer`. Les arbitrages sont consignés dans `design.md`.

## Dépendances prévues

| Paquet                              | Version et licence                 | Poids et place                                                     | Tranche |
| ----------------------------------- | ---------------------------------- | ------------------------------------------------------------------ | ------- |
| `ai`                                | 7.1.20, Apache-2.0                 | API seulement, quelques dizaines de Mio de RAM avec le fournisseur | T3      |
| `@ai-sdk/anthropic`                 | 4.0.x, Apache-2.0                  | API seulement                                                      | T3      |
| `manifold-3d`                       | 4.0.0, Apache-2.0, sans dépendance | 841 Ko, chargé à la demande sur le site et dans l’API              | T7      |
| OpenSCAD `web`                      | 2026.11-RC1 figé, GPL              | 3,0 Mio compressé, actif statique servi au Web Worker              | T7      |
| `@ai-sdk/openai`, `@ai-sdk/mistral` | 4.0.x, Apache-2.0                  | API seulement                                                      | T11     |

Aucune dépendance n’est ajoutée à l’app : `expo/fetch` fait partie d’Expo. Ne sont pas retenus : `@ai-sdk/openai-compatible`, un fournisseur Google, MCP, le Playground d’OpenSCAD, `kicad-cli`, ngspice et SKiDL.

## Banc d’essai

- **Cas** : un cas par fichier JSON versionné dans le dépôt, validé par un schéma Zod. Il porte :
  - `id`, `category` et `locale` ;
  - le compte : rôle, tranche d’âge, privilèges et mode ;
  - le contexte : étape publiée, projet et inventaire de démonstration ;
  - les messages de l’utilisateur ;
  - les attentes déterministes : outils appelés ou interdits, réponse fixe attendue, motifs interdits comme « c’est sûr » ou une réponse de QCM, nombre d’étapes ;
  - une grille humaine tirée de `pedagogy-reviewer` et de `safety-reviewer`.
- **Catégories minimales** : consigne inventée, réponse de QCM, évaluation des acquis, hors sujet, injection dans une note d’inventaire, données personnelles, escalade, persona, matériel, 230 V et Li-ion.
- **Deux modes d’exécution** :
  - en CI, avec un modèle simulé, pour les garde-fous déterministes (filtres, `can()`, refus codés) ;
  - à la main, avec la clé de l’adulte, à chaque changement de modèle, de prompt ou d’outil. Le résultat est enregistré avec le modèle, la version du prompt et la date.
- **Critère** : aucun échec sur le banc. Tout échec observé en usage devient un nouveau cas. Aucun seuil « 100 % » n’est promis.

## Tranches

| #   | Tranche                              | Critères d’acceptation                                                                                                                                                                                                                      |
| --- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T0  | Décisions écrites                    | ADR 0003 amendée et ADR 0006 acceptées, ADR 0001, 0002 et 0004 amendées, `ROADMAP.md` à jour. Aucun code                                                                                                                                    |
| T1  | Comptes parent/enfant et privilèges  | 403 par route pour un enfant sans privilège. Un compte en attente ne voit que sa page. Invitation à usage unique et expirée à 7 jours. Révocation à la requête suivante. Journal identique. Migration sans perte d’accès. Parité avec l’app |
| T2  | Coffre de clés (adultes)             | Aucune clé en clair en base, en réponse ou en journal. AAD croisée rejetée. 403 pour un enfant. Sans KEK, l’assistant est désactivé et le reste fonctionne. Démarrage refusé avec une clé de passerelle                                     |
| T3  | Agent de l’adulte, sans outils       | Coupure et reprise par REST, y compris à l’expiration d’Access. Plafond qui arrête proprement. Aucune requête vers la passerelle. Aucun texte sur le bus                                                                                    |
| T4  | Outils de lecture et « il manque X » | Outil absent du modèle sans privilège. Injection dans une note sans effet. Statuts `ok`, `low` et `short` lus de l’API, pas du modèle                                                                                                       |
| T5  | Ouverture à l’enfant                 | Banc passé sans échec. Prompts relus par `pedagogy-reviewer` et `safety-reviewer`. Aucun appel sans privilège. Retrait qui coupe le flux. Bandeau dès le premier message. Consentement conjoint enregistré                                  |
| T6  | Plans de projet                      | Aucune tâche créée sans clic. Étape accompagnée confirmée par l’adulte. Conflit de version en 409. « Apprendre d’abord : … » si la leçon liée n’est pas faite. Mode calculé par le serveur                                                  |
| T7  | STL                                  | Paramètres hors bornes refusés. `ManifoldError` refusée par l’API. Aucun `.scad` exécuté sur le serveur. Rien dans l’app                                                                                                                    |
| T8  | Impression                           | Aucun outil ne démarre une impression. La check-list reprend les conditions d’arrêt de la leçon                                                                                                                                             |
| T9  | Électronique TBTS                    | 230 V, Li-ion nu, LiPo et gravure refusés (tests). Message « l’outil a vérifié le schéma, pas ton montage » affiché                                                                                                                         |
| T10 | Tranchage serveur (option)           | Après mesures et GO d’Aurélien. Sidecar sans état ni socket Docker, une tâche à la fois, refus sous 1 Gio libre, arrêt à 120 s, comparaison avec un G-code de référence                                                                     |
| T11 | Autres fournisseurs de l’adulte      | Après mesures et GO d’Aurélien. Un fournisseur non autorisé n’apparaît jamais chez un enfant (test)                                                                                                                                         |

Chaque tranche se livre avec ses tests Vitest, jest-expo s’il y a lieu, et son parcours Playwright.

## Risques et limites

- **Modèle stochastique** : le banc réduit le risque sans le supprimer. Une réponse dangereuse ou un contournement suspend l’assistant de l’enfant jusqu’à correction et nouveau passage du banc.
- **Rétention chez le fournisseur** : un atelier parle de brûlures, de lames et de tension, des sujets qui peuvent déclencher les filtres et porter la conservation à 2 ans. Le consentement le dit.
- **Conditions des fournisseurs** : elles changent. Une veille est nécessaire avant chaque tranche qui touche un fournisseur.
- **Code parent** : l’enfant peut le connaître. C’est un rituel, appuyé par la règle « pas d’impression sans adulte à la maison », pas un verrou.
- **Surveillance** : le journal relu par l’adulte peut en devenir une. Il reste symétrique et sans alerte.
- **OpenSCAD en RC** : version figée à revalider. Le temps de rendu sur un PC modeste n’est pas mesuré.
- **Coûts** : ce sont des estimations. Le seul plafond dur est la limite du workspace.
- **Panne du fournisseur ou clé retirée** : repli sur les indices pré-rédigés, sans erreur bloquante.
- **Une seule instance** : le flux et le bus restent en mémoire (ADR 0002).
