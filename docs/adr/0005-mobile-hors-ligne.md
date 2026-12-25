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

| Élément         | Choix                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Persistance     | `PersistQueryClientProvider` de `@tanstack/react-query-persist-client`, avec `createAsyncStoragePersister` de `@tanstack/query-async-storage-persister` (écritures regroupées au plus une fois par seconde, et immédiates au passage en arrière-plan). `maxAge` vaut 7 jours. Le `buster` vaut `version+versionCode/build/schéma` : version et `versionCode` de `app.json`, `EXPO_PUBLIC_BUILD_ID` (le commit de l’APK, injecté par le job `mobile` de la CI, `dev` en local) et `cacheSchemaVersion` (`src/offline.ts`). Les mutations ne sont jamais déshydratées.                                               |
| Liste blanche   | Chaque requête gardée étale `kept` (`src/cache.ts`) : `meta: { persist: true }` et un `gcTime` de 7 jours. `shouldDehydrateQuery` ne garde que ces requêtes. Les requêtes marquées : profil, catalogue, parcours, leçon, repère, fin de leçon, QCM, réalisation, progression, reprise, badges, historique, compétences, projets, projet, tableau, matériel, listes, fiches et historique de l’inventaire. Un test vérifie que la photo, les appareils, la bibliothèque, le sélecteur d’articles et les validations ne le sont pas.                                                                                 |
| Âge par lecture | Une lecture dont la donnée a plus de 7 jours (`dataUpdatedAt`) n’est ni écrite ni restaurée. Sans cela, un téléphone resté hors ligne réécrirait de vieilles données sous un horodatage neuf. Les lectures restaurées gardent aussi un `gcTime` de 7 jours en mémoire (`hydrateOptions`) : une lecture quittée depuis 5 minutes sortirait sinon du fichier.                                                                                                                                                                                                                                                        |
| Chiffrement     | AES-256-GCM de `@noble/ciphers` (`managedNonce(gcm)`), avec un nonce aléatoire de 12 octets par écriture, placé devant le texte chiffré. La donnée authentifiée est l’identifiant du compte propriétaire. La clé de 32 octets vient de `getRandomBytes` d’`expo-crypto`. Elle est rangée sous `promethee.cache` dans `expo-secure-store`, avec `WHEN_UNLOCKED_THIS_DEVICE_ONLY`, avec le compte propriétaire et l’identifiant de la clé d’appareil sous laquelle elle a été créée. Elle reste en mémoire après sa première lecture.                                                                                |
| Fichier         | Un seul fichier, `promethee-cache.bin`, dans les documents de l’app, écrit par `expo-file-system`. Chaque écriture passe par un brouillon `promethee-cache.bin.tmp`, puis le déplace sur le fichier (`move` avec `overwrite`) : un arrêt brutal laisse l’ancien fichier ou le nouveau. Le démarrage efface un brouillon resté. Le JSON est échappé en ASCII avant chiffrement : Hermes fournit `TextEncoder` mais pas `TextDecoder` (`lib/VM/JSLib` du dépôt Hermes ne contient que `TextEncoder.cpp`), donc `bytesToUtf8` de `@noble/ciphers` échouerait.                                                         |
| Propriétaire    | Rien n’est écrit sans propriétaire. Le propriétaire est fixé par le profil lu (`claim`, appelé par l’accueil) ou par le fichier restauré. La restauration exige une clé de cache créée sous la clé d’appareil enregistrée et un déchiffrement valide ; sinon le fichier et la clé sont effacés. Un profil d’un autre compte efface le fichier et retire les lectures en mémoire, sauf le profil. Chaque texte retient la génération de propriétaire de sa sérialisation : un texte sérialisé avant un effacement ou un changement de propriétaire n’est jamais écrit.                                              |
| Effacement      | `wipe()` coupe aussitôt les écritures, puis supprime le brouillon, le fichier et la clé. Toutes les opérations sur le fichier passent par une file. La déconnexion efface avant d’appeler le serveur, donc même si la révocation échoue, faute de réseau ou par une erreur du serveur. Le 401 sur la clé d’appareil efface aussi, et l’écran de connexion s’ouvre même si le magasin sécurisé échoue. La connexion d’un compte efface avant d’enregistrer la nouvelle clé d’appareil. La restauration d’un cache périmé ou d’un autre build efface aussi. La fermeture de l’app arrête les écritures sans effacer. |
| Démarrage       | Si la sonde `GET /info` échoue faute de réseau, qu’une clé d’appareil est enregistrée et que la restauration a remis un profil dans le cache, l’app ouvre l’accueil sur ces lectures. La décision est prise après l’hydratation (`onSuccess` du fournisseur). Le bandeau « Pas de réseau » s’affiche aussitôt, la sonde passant par le suivi réseau. Sans profil restauré (aucun cache, cache périmé, autre build, lectures toutes trop vieilles), l’écran d’attente du réseau reste inchangé.                                                                                                                     |
| Écritures       | Aucun changement : une écriture sans réseau échoue avec l’erreur réseau et le bandeau.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

La réalisation d’une leçon (`lesson-realization`) est gardée : elle ne contient que le nom, la taille et la date du fichier STL rattaché à une leçon, jamais son contenu. Restent hors du fichier : `profile-photo`, `devices`, `artifacts` (la bibliothèque, absente de la liste d’Aurélien), `practical-candidates` (les esquisses des autres apprenants, vues par l’administrateur) et `inventory-picker` (résultats de recherche passagers).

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

Avec ces dépendances, le bundle Hermes produit par `expo export --platform android` pèse 3,19 Mo (3 190 614 octets). `expo prebuild` autolinke `expo-crypto`, `expo-file-system` et `expo-secure-store`, et le manifeste généré garde `android:allowBackup="false"`.

## Modèle de menace

- **Vol du téléphone verrouillé.** Le fichier est illisible sans la clé du Keystore, accessible seulement appareil déverrouillé (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`). Révoquer l’appareil depuis le site efface le cache au premier 401, dès que le téléphone retrouve le réseau.
- **Vol du téléphone déverrouillé.** Pas de protection supplémentaire : l’app ouverte montre déjà ces données. Au plus 7 jours de lectures sont exposés, et seulement les données de la liste blanche.
- **Sauvegarde.** `android.allowBackup` reste à `false` dans `app.json` : ni le fichier ni la clé ne partent dans une sauvegarde Google ou `adb backup`. La clé du Keystore ne quitte jamais l’appareil ; un fichier copié ailleurs reste illisible.
- **Altération du fichier.** GCM la détecte. L’identifiant du compte, en donnée authentifiée, empêche aussi de rejouer le fichier d’un autre compte avec une autre clé.
- **Autre compte sur le même téléphone.** La déconnexion efface tout. Une connexion efface aussi ce qui resterait. Un fichier dont le propriétaire ne correspond pas au profil lu est effacé.
- **Accès root ou application malveillante privilégiée.** Hors de portée, comme pour la clé d’appareil (ADR 0004).

## Limites

- Après une déconnexion dont la révocation échoue, faute de réseau ou par une erreur du serveur (500, 503), l’app reste connectée, le cache est effacé et plus rien n’est écrit sur le téléphone jusqu’au prochain démarrage.
- Un appareil révoqué hors ligne garde son cache jusqu’à son retour sur le réseau, dans la limite de 7 jours.
- Un passe Cloudflare Access expiré ouvre toujours l’écran Access au démarrage, même hors ligne : le cache n’est pas montré sans passe valide.
- Chaque écriture rechiffre tout le cache en JavaScript, au plus une fois par seconde. La vitesse sur les téléphones de la famille reste à mesurer.
- Le `buster` change à chaque APK de la CI : une mise à jour repart sans cache, puis le reconstitue dès que le réseau répond.
- Les tests jest-expo simulent `expo-file-system`, `expo-crypto` et le magasin sécurisé ; le Keystore réel et l’autolinking sont vérifiés par `expo prebuild` et la CI.

## Amendement du 25/12/2026 : droit retiré (phase 9, T1)

Les comptes enfants ont des privilèges par fonctionnalité (ADR 0003 amendée). Un parent peut retirer un droit pendant que le téléphone garde des lectures de ce droit. Règle ajoutée :

- un 403 `PRIVILEGE_REQUIRED` porte le code refusé (`params.privilege`). `handleError` (`src/session/useSession.ts`) retire alors les lectures qui en dépendent, d’après la table `privilegeQueryRoots` (`src/privileges.ts`), relit le profil et réécrit aussitôt le cache chiffré (`flush`) ;
- une lecture encore affichée garde son erreur (« Demande à ton parent ») mais perd ses données, qui ne sont donc plus écrites sur le téléphone ; une lecture inactive est retirée. Retirer une requête affichée la ferait relire aussitôt, en boucle sur le même 403 ;
- un téléphone hors ligne garde ces lectures jusqu’à son retour sur le réseau, dans la limite de 7 jours, comme pour un appareil révoqué.

La table suit les clés de requête de l’app : un nouvel écran qui lit des données sous privilège y ajoute la racine de sa clé.
