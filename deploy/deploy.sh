#!/usr/bin/env bash
set -euo pipefail
umask 077
export PATH=/usr/bin:/bin
cd /srv/promethee

read -r verb revision api_digest web_digest extra <<< "${SSH_ORIGINAL_COMMAND:-}"
if [[ "$verb" != deploy || ! "$revision" =~ ^[0-9a-f]{40}$ ||
      ! "$api_digest" =~ ^sha256:[0-9a-f]{64}$ ||
      ! "$web_digest" =~ ^sha256:[0-9a-f]{64}$ || -n "$extra" ||
      "${SSH_ORIGINAL_COMMAND:-}" == *$'\n'* ]]; then
  echo 'Commande attendue : deploy <commit> <digest-api> <digest-web>' >&2
  exit 2
fi

exec 9>.deploy.lock
flock -w 300 9
mkdir -p backups
release=$(mktemp .release.XXXXXX)
trap 'rm -f -- "$release"' EXIT
printf 'RELEASE_SHA=%s\nAPI_DIGEST=%s\nWEB_DIGEST=%s\n' \
  "$revision" "$api_digest" "$web_digest" > "$release"

compose() {
  local selected=$1
  shift
  docker compose --env-file .env --env-file "$selected" -f compose.yaml "$@"
}

# Keeps the healthy release and the previous one (rollback), then removes
# the older images of the same repositories. Never fails the deployment:
# Docker refuses to remove an image a container still uses.
prune_images() {
  local keep repository image
  keep=$(compose .release config --images) || return 0
  if [[ -f .release.previous ]]; then
    keep+=$'\n'$(compose .release.previous config --images) || return 0
  fi
  for repository in $(sed 's/@.*//' <<< "$keep" | sort -u); do
    while read -r image; do
      if [[ "$image" != *@sha256:* ]] || grep -qxF -- "$image" <<< "$keep"; then
        continue
      fi
      docker image rm -- "$image" > /dev/null && printf 'Image retirée : %s\n' "$image"
    done < <(docker images --digests --format '{{.Repository}}@{{.Digest}}' -- "$repository")
  done
  return 0
}

compose "$release" config --quiet
compose "$release" pull
if [[ -f .release ]] && cmp -s .release "$release" &&
   compose "$release" exec -T promethee-web curl -fsS http://127.0.0.1:8080/health/ready; then
  exit 0
fi

compose "$release" stop promethee-web promethee-api
if [[ -f data/promethee.db ]]; then
  backup=$(mktemp -d "backups/$(date -u +%Y%m%dT%H%M%SZ)-XXXXXX")
  if ! sqlite3 -batch -bail -readonly data/promethee.db ".backup '$backup/promethee.db'" ||
     [[ "$(sqlite3 -batch -bail -readonly "$backup/promethee.db" 'PRAGMA integrity_check;')" != ok ]]; then
    echo "Sauvegarde non validée. La migration est abandonnée." >&2
    if [[ -f .release ]]; then
      compose .release up -d --pull never --wait --wait-timeout 120
    fi
    exit 1
  fi
  printf 'Sauvegarde avant migration : %s/promethee.db\n' "$backup"
fi

if ! compose "$release" run --rm --no-deps --pull never -T promethee-api pnpm db:migrate ||
   ! compose "$release" up -d --pull never --force-recreate --wait --wait-timeout 120; then
  compose "$release" logs --tail 50 || true
  compose "$release" stop promethee-web promethee-api
  echo "Échec du déploiement. Examiner la migration et la sauvegarde avant toute restauration." >&2
  exit 1
fi
if [[ -f .release ]] && ! cmp -s .release "$release"; then
  cp -f -- .release .release.previous
fi
mv -f -- "$release" .release
printf 'Version saine : %s\n' "$revision"
prune_images || true
