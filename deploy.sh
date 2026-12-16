#!/usr/bin/env bash
# Manual deploy: fetch main from GitHub, fast-forward, rebuild folio services.
# Same logic as folio-autodeploy.sh but runs as the invoking user (no systemd).
# The autodeploy timer does this automatically every 5min — use this to deploy now.
set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")" && pwd)"
REMOTE="${FOLIO_DEPLOY_REMOTE:-https://github.com/HephaestusWorkshopTX/Folio-Library-Server.git}"
BRANCH="${FOLIO_DEPLOY_BRANCH:-main}"
SERVICES="${FOLIO_DEPLOY_SERVICES:-folio webhook-server}"

cd "$REPO_DIR"

current_branch="$(git rev-parse --abbrev-ref HEAD)"
if [ "$current_branch" != "$BRANCH" ]; then
  echo "Checkout is on '$current_branch', not '$BRANCH'; refusing to deploy"
  exit 1
fi

git fetch --quiet "$REMOTE" "$BRANCH"
head="$(git rev-parse HEAD)"
upstream="$(git rev-parse FETCH_HEAD)"

if ! git diff --quiet HEAD --; then
  echo "Tracked files have local changes; not deploying"
  exit 1
fi
if [ "$head" != "$upstream" ]; then
  git merge --quiet --ff-only FETCH_HEAD || {
    echo "Local commits are not on GitHub $BRANCH; not deploying"
    exit 1
  }
  head="$(git rev-parse HEAD)"
  echo "Pulled $BRANCH at ${head:0:7}"
else
  echo "$BRANCH already at ${head:0:7}"
fi

echo "Rebuilding $SERVICES at ${head:0:7}"

# Remove containers squatting on this project's container names without belonging
# to it. Compose only adopts containers carrying its own project labels — after a
# directory rename, fresh clone, or manual start, a foreign container with a
# conflicting name hard-fails `up` with "name already in use".
remove_orphaned_container_conflicts() {
  local owned name id
  owned="$(docker compose ps -aq 2>/dev/null || true)"
  docker compose config 2>/dev/null \
    | awk '$1=="container_name:"{print $2}' \
    | while read -r name; do
        [ -z "$name" ] && continue
        id="$(docker ps -aq --filter "name=^/${name}$" | head -1)"
        if [ -n "$id" ] && ! printf '%s\n' "$owned" | grep -qF "$id"; then
          echo "Removing orphaned container occupying '$name' (not part of this compose project)"
          docker rm -f "$id" >/dev/null
        fi
      done
}

remove_orphaned_container_conflicts
# shellcheck disable=SC2086
APP_GIT_SHA="${head:0:7}" docker compose up -d --build $SERVICES
echo "Deployed ${head:0:7}"
