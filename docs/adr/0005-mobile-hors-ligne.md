# ADR 0005 — Lecture hors ligne chiffrée sur le téléphone

Statut : **Acceptée** le 25 décembre 2026 par Aurélien. Elle complète l’ADR 0004, qui ne gardait rien hors ligne.

## Contexte

L’app Android (ADR 0004) gardait le cache des requêtes en mémoire seulement. Sans réseau au démarrage, l’enfant ne voyait que l’erreur « Impossible de joindre l’API », même pour relire une leçon déjà ouverte. Garder ce cache sur le téléphone revient à y stocker des données de l’enfant : leçons, progrès, projets. Il fallait donc choisir les données gardées, leur durée, leur chiffrement et leur effacement.

## Décision d’Aurélien (25 décembre 2026)

- Les lectures de l’app sont persistées sur le téléphone, chiffrées. La clé est générée aléatoirement et stockée dans `expo-secure-store`, donc dans le Keystore Android.
- La rétention est de 7 jours au plus. Le cache se renouvelle tant que le réseau marche.
- L’effacement est immédiat à la déconnexion, au premier 401 du serveur sur la clé d’appareil (appareil révoqué), au changement de compte et au changement de format (version de l’app ou du schéma de cache).
- Données gardées : parcours et leçons, progression, projets et tableau, inventaire et matériel, badges et compétences, historique, profil minimal nécessaire à l’affichage.
- Données exclues : la photo, le contenu des STL, la liste des appareils et toute donnée binaire.
- Pas de file d’écritures hors ligne. Les écritures gardent leur comportement : bandeau et erreur réseau.

## Solution retenue

| Élément         | Choix                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Persistance     | `PersistQueryClientProvider` de `@tanstack/react-query-persist-client`, avec `createAsyncStoragePersister` de `@tanstack/query-async-storage-persister` (écritures regroupées au plus une fois par seconde). `maxAge` vaut 7 jours. Le `buster` vaut `version+versionCode/schéma` de `app.json` et de `cacheSchemaVersion` (`src/offline.ts`). Les mutations ne sont jamais déshydratées.                                                                                                                |
| Liste blanche   | `shouldDehydrateQuery` ne garde que les clés listées dans `persistedKeys` : `profile`, `catalog`, `course`, `lesson`, `lesson-bookmark`, `lesson-completion`, `lesson-realization`, `exercise`, `learning-progress`, `learning-resume`, `learning-rewards`, `learning-history`, `skills`, `projects`, `project`, `project-board`, `project-materials`, `inventory`, `inventory-item`. La lecture refait le même filtre.                                                                                  |
| Âge par lecture | Une lecture dont la donnée a plus de 7 jours (`dataUpdatedAt`) n’est ni écrite ni restaurée. Sans cela, un téléphone resté hors ligne réécrirait de vieilles données sous un horodatage neuf. Les clés listées gardent un `gcTime` de 7 jours en mémoire : une lecture quittée depuis 5 minutes resterait sinon hors du fichier.                                                                                                                                                                         |
| Chiffrement     | AES-256-GCM de `@noble/ciphers` (`managedNonce(gcm)`), avec un nonce aléatoire de 12 octets par écriture, placé devant le texte chiffré. La donnée authentifiée est l’identifiant du compte propriétaire. La clé de 32 octets vient de `getRandomBytes` d’`expo-crypto`. Elle est rangée avec ce propriétaire sous `promethee.cache` dans `expo-secure-store`, avec `WHEN_UNLOCKED_THIS_DEVICE_ONLY`.                                                                                                    |
| Fichier         | Un seul fichier, `promethee-cache.bin`, dans les documents de l’app, écrit par `expo-file-system`. Le JSON est échappé en ASCII avant chiffrement : un octet par caractère, sans `TextDecoder`, que Hermes peut ne pas fournir.                                                                                                                                                                                                                                                                          |
| Propriétaire    | Rien n’est écrit sans propriétaire. Le propriétaire est fixé par le profil lu (`claim`) ou par le fichier restauré. La restauration exige une clé d’appareil enregistrée, une clé de cache et un déchiffrement valide ; sinon le fichier et la clé sont effacés. Un profil d’un autre compte efface le fichier et retire les lectures en mémoire, sauf le profil.                                                                                                                                        |
| Effacement      | `wipe()` coupe aussitôt les écritures, puis supprime le fichier, puis la clé. Toutes les opérations sur le fichier passent par une file : une écriture demandée avant un effacement est soit faite avant lui, soit abandonnée. La déconnexion efface avant d’appeler le serveur, donc même si la révocation échoue faute de réseau. Le 401 sur la clé d’appareil, la connexion d’un compte et la restauration d’un autre format effacent aussi. La fermeture de l’app arrête les écritures sans effacer. |
| Démarrage       | Si la sonde `GET /info` échoue faute de réseau, qu’une clé d’appareil est enregistrée et que des lectures ont été restaurées, l’app ouvre l’accueil sur ces lectures. Le bandeau « Pas de réseau » s’affiche aussitôt, la sonde passant par le suivi réseau. Sans lectures restaurées, l’écran d’attente du réseau reste inchangé.                                                                                                                                                                       |
| Écritures       | Aucun changement : une écriture sans réseau échoue avec l’erreur réseau et le bandeau.                                                                                                                                                                                                                                                                                                                                                                                                                   |

La liste garde `lesson-realization`, qui ne contient que le nom, la taille et la date du fichier STL rattaché à une leçon, jamais son contenu. Restent hors du fichier : `profile-photo`, `devices`, `artifacts` (la bibliothèque, absente de la liste d’Aurélien), `practical-candidates` (les esquisses des autres apprenants, vues par l’administrateur) et `inventory-picker` (résultats de recherche passagers).

## Options comparées

| Option                                                                                | Verdict                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `react-native-mmkv` 4.3.2 avec `encryptionKey`                                        | Écartée. La v4 est un module Nitro : il faut aussi `react-native-nitro-modules` 0.37.2, soit deux modules natifs C++ de plus à compiler dans le job Gradle. Son README annonce AES-128 par défaut, AES-256 en option, sans authentification documentée : une altération du fichier ne serait pas détectée. Son stockage synchrone n’apporte rien ici, les écritures étant regroupées. |
| `@react-native-async-storage/async-storage` avec le persister                         | Écartée. Un module natif de plus, qui stocke en clair : le chiffrement resterait à écrire par-dessus.                                                                                                                                                                                                                                                                                 |
| Fichier chiffré en AES-GCM par une bibliothèque JavaScript auditée, avec le persister | **Retenue.** `@noble/ciphers` est en JavaScript pur, sans dépendance, auditée par Cure53 en septembre 2024 (version 1.0.0). `expo-file-system` fait déjà partie des dépendances d’`expo` et donc de l’APK. `expo-crypto` est un module Expo officiel, léger, autolinké par le `prebuild` actuel. GCM authentifie le contenu : un fichier altéré est rejeté puis effacé.               |
| Cache dans `expo-secure-store` directement                                            | Écartée. Le magasin sécurisé est fait pour de petits secrets ; un cache de plusieurs centaines de Ko y serait lent.                                                                                                                                                                                                                                                                   |

## Dépendances ajoutées

| Paquet                                    | Version  | Poids                                                                                                     |
| ----------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------- |
| `@tanstack/react-query-persist-client`    | ^5.108.4 | JavaScript pur, alignée sur `@tanstack/react-query` 5.108.4 ; tire `@tanstack/query-persist-client-core`. |
| `@tanstack/query-async-storage-persister` | ^5.108.4 | JavaScript pur, quelques Ko.                                                                              |
| `@noble/ciphers`                          | ^2.5.0   | JavaScript pur, sans dépendance. Seuls `aes.js`, `utils.js` et `_polyval.js` entrent dans le bundle.      |
| `expo-crypto`                             | ~58.0.9  | Module natif Expo officiel (Kotlin), autolinké ; aucune bibliothèque Android tierce.                      |
| `expo-file-system`                        | ~58.0.18 | Déjà installé comme dépendance d’`expo` : déclaré pour être importé, sans poids natif nouveau.            |

Avec ces dépendances, le bundle Hermes produit par `expo export --platform android` pèse 3,19 Mo. `expo prebuild` autolinke `expo-crypto`, `expo-file-system` et `expo-secure-store`, et le manifeste généré garde `android:allowBackup="false"`.

## Modèle de menace

- **Vol du téléphone verrouillé.** Le fichier est illisible sans la clé du Keystore, accessible seulement appareil déverrouillé (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`). Révoquer l’appareil depuis le site efface le cache au premier 401, dès que le téléphone retrouve le réseau.
- **Vol du téléphone déverrouillé.** Pas de protection supplémentaire : l’app ouverte montre déjà ces données. Au plus 7 jours de lectures sont exposés, et seulement les données de la liste blanche.
- **Sauvegarde.** `android.allowBackup` reste à `false` dans `app.json` : ni le fichier ni la clé ne partent dans une sauvegarde Google ou `adb backup`. La clé du Keystore ne quitte jamais l’appareil ; un fichier copié ailleurs reste illisible.
- **Altération du fichier.** GCM la détecte. L’identifiant du compte, en donnée authentifiée, empêche aussi de rejouer le fichier d’un autre compte avec une autre clé.
- **Autre compte sur le même téléphone.** La déconnexion efface tout. Une connexion efface aussi ce qui resterait. Un fichier dont le propriétaire ne correspond pas au profil lu est effacé.
- **Accès root ou application malveillante privilégiée.** Hors de portée, comme pour la clé d’appareil (ADR 0004).

## Limites

- Après une déconnexion échouée faute de réseau, l’app reste connectée mais n’écrit plus rien sur le téléphone jusqu’au prochain démarrage.
- Un appareil révoqué hors ligne garde son cache jusqu’à son retour sur le réseau, dans la limite de 7 jours.
- Un passe Cloudflare Access expiré ouvre toujours l’écran Access au démarrage, même hors ligne : le cache n’est pas montré sans passe valide.
- Chaque écriture rechiffre tout le cache en JavaScript, au plus une fois par seconde. La vitesse sur les téléphones de la famille reste à mesurer.
- Le fichier n’est pas écrit de façon atomique. Un arrêt brutal pendant l’écriture laisse un fichier que GCM rejette : il est effacé et l’app repart sans cache.
- Les tests jest-expo simulent `expo-file-system`, `expo-crypto` et le magasin sécurisé ; le Keystore réel et l’autolinking sont vérifiés par `expo prebuild` et la CI.
