# Déployer Prométhée sur le VPS Portfolio

Prométhée utilise une pile Compose autonome sous `/srv/promethee`. Le web rejoint le réseau Docker externe `edge` de Caddy. L’API et son stockage restent dans la pile Prométhée. Aucun port de la pile n’est publié sur le VPS.

## Préparer le dépôt et le VPS

1. Rattacher ce dépôt à GitHub et envoyer les changements à publier sur `main`. Laisser la CI valider le dépôt.
2. Sur le VPS, prévoir Docker Compose, Bash, `flock` et le client `sqlite3`. Installer `deploy/compose.yaml` et `deploy/deploy.sh` dans `/srv/promethee`. Le compte SSH de déploiement doit pouvoir écrire dans ce dossier et exécuter Docker. Préparer `data/` pour l’UID 1000 du conteneur, avec lecture et écriture également possibles pour le compte de déploiement. Conserver `backups/` en accès privé.
3. Créer `/srv/promethee/.env` en mode 600. Adapter `IMAGE_REPOSITORY` au dépôt GitHub si son nom diffère de l’exemple. Pour des images GHCR privées, authentifier le compte Docker du VPS avec un accès en lecture aux deux packages.

   ```dotenv
   IMAGE_REPOSITORY=ghcr.io/aurelienfeignon/promethee
   AUTH_ORIGINS=https://promethee.aurelienfeignon.com
   ```

4. Configurer `promethee.aurelienfeignon.com` dans la zone Cloudflare avec la même entrée d’origine que Portfolio si les deux sites passent par le même Caddy. Ajouter ce bloc à la configuration Caddy de la pile `edge`, puis valider et recharger cette configuration lors de l’activation du service.

   ```caddyfile
   promethee.aurelienfeignon.com {
       reverse_proxy promethee:8080
   }
   ```

5. Créer l’environnement GitHub Actions `production`. Le workflow vérifie que le sous-domaine redirige vers Cloudflare Access pour un visiteur anonyme. Ajouter les secrets `VPS_HOST`, `VPS_USER`, `VPS_HOST_KEY` (ligne `known_hosts` vérifiée depuis le VPS) et `VPS_SSH_KEY` (clé privée dédiée à Prométhée). Sur le VPS, associer la clé publique à cette commande forcée dans `authorized_keys`.

   ```text
   restrict,command="/srv/promethee/deploy.sh" ssh-ed25519 AAAA… promethee-ci
   ```

## Activer l’assistant : clé de coffre

L’assistant reste désactivé tant que l’API n’a pas de clé de coffre (KEK, ADR 0006 et `README.md`). Le reste de l’atelier fonctionne sans elle. Pour l’activer, Aurélien fait ce geste une fois sur le VPS, avant le déploiement qui doit la lire :

1. Créer la KEK hors de `data/`, lisible par le seul UID 1000 du conteneur :

   ```sh
   cd /srv/promethee
   install -d -m 700 -o 1000 -g 1000 secrets
   (umask 077 && head -c 32 /dev/urandom > secrets/ai-keyring)
   chown 1000:1000 secrets/ai-keyring && chmod 400 secrets/ai-keyring
   ```

2. Copier `secrets/ai-keyring` hors du VPS, dans un coffre distinct des sauvegardes SQLite (gestionnaire de mots de passe, support chiffré). Sans cette copie, une restauration de la base ne relit aucune clé et les adultes devront les ressaisir.
3. Vérifier que le `compose.yaml` installé dans `/srv/promethee` est celui de `deploy/compose.yaml`, qui monte la KEK en lecture seule sur `/run/secrets/promethee/ai-keyring` et définit `AI_KEYRING_FILE`.
4. Déployer, puis vérifier que `GET /api/v1/info` renvoie `"aiAvailable": true` et qu’un adulte voit le formulaire d’ajout dans « Mon compte ».

Depuis le 26/12, la KEK est installée sur le VPS et ce montage est dans `deploy/compose.yaml`. Sur une nouvelle installation, créer la KEK (étape 1) **avant** le premier démarrage : si le fichier manquait, Docker créerait à sa place un répertoire appartenant à root, et l’API refuserait alors de démarrer. Ne jamais définir `AI_GATEWAY_API_KEY`, `VERCEL_OIDC_TOKEN` ni `PROMETHEE_TEST_KEY_VERIFIER` dans `.env` : l’API refuse de démarrer avec les deux premières, et avec la troisième hors de `NODE_ENV=test`. La rotation de la KEK n’est pas prévue au MVP : supprimer les clés dans « Mon compte », remplacer le fichier, redémarrer, puis ressaisir les clés.

## Publier une version

Depuis GitHub Actions, lancer manuellement le workflow **CI** sur `main`. Cocher l’option de déploiement pour appliquer la version sur le VPS. Par défaut, le workflow publie seulement les images. Après validation, GitHub construit les deux images et les publie dans GHCR avec le SHA du commit. Le VPS tire les deux digests avant d’arrêter les conteneurs Prométhée. Le script vérifie une sauvegarde SQLite et applique les migrations avant de redémarrer la pile. Les sondes Compose vérifient l’application depuis le VPS. Une dernière requête publique vérifie le contrôle d’accès.

Une fois la version saine, le script copie l’ancien `.release` dans `.release.previous`. Il retire ensuite les images Prométhée qui ne sont ni la version saine ni la précédente : chaque déploiement libère ainsi environ 2,5 Go. Docker refuse de retirer une image encore utilisée, et ce nettoyage ne fait jamais échouer le déploiement. Il ne touche ni aux autres piles ni aux images locales `promethee-dev` et `promethee-e2e`.

Le premier déploiement prépare le schéma. La [procédure d’exploitation](../README.md) décrit la création des comptes et la publication du catalogue. Pour exécuter une commande d’administration dans l’image déjà déployée, se placer dans `/srv/promethee` et préfixer la commande par `docker compose --env-file .env --env-file .release run --rm --no-deps -T promethee-api`. Publier aussi le QCM de la première leçon si la base est neuve. Les révisions de contenus déjà publiés s’appliquent explicitement selon leur version de départ.

## Reprendre après un échec

Le fichier `.release` conserve les références de la dernière version saine, `.release.previous` celles de la précédente, dont les images restent sur le VPS. Pour revenir à la précédente, permuter les fichiers avant de redémarrer : `cp .release .release.failed && cp .release.previous .release`. Sans cette permutation, un nouveau déploiement de la version fautive croirait la trouver déjà en place, et le suivant retirerait les images de la version saine. En cas d’échec après le début de la migration, le script arrête la pile. Consulter les logs du job et vérifier l’état du schéma. Si la migration a modifié le schéma et qu’il faut revenir en arrière, conserver une copie de la base en échec, puis restaurer la sauvegarde vérifiée dans le répertoire de données, API arrêtée et sans réutiliser les fichiers `-wal` et `-shm` de la base en échec. Restaurer les permissions du fichier. Redémarrer ensuite avec `docker compose --env-file .env --env-file .release up -d --pull never --force-recreate --wait`, puis vérifier `/health/ready`.

La sauvegarde de déploiement couvre SQLite. Sauvegarder aussi `data/artifacts/` et conserver une copie hors du VPS selon le besoin de restauration.
