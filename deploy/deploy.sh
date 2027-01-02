#!/bin/bash
# Updates the site of the school to a commit of main. GitHub Actions runs it over SSH after CI.
#
# Installed as /usr/local/sbin/school-deploy, outside the repository, as the only command
# its SSH key may run (docs/deploy.md, "Автодеплой"). The requested "command" is the commit.
# Only api and web are updated. Minecraft, the databases and the proxy keep running: children may
# be in the game, and the proxy also serves other sites.
# The Actions log is public, so details go to the log file on the server.
set -Eeuo pipefail

DIR=${SCHOOL_DIR:-/opt/atlantic_school}
BACKUPS=${SCHOOL_BACKUPS:-/root/backups}
LOG=${SCHOOL_LOG:-/var/log/school-deploy.log}
LOCK=${SCHOOL_LOCK:-/run/lock/school-deploy.lock}
WAIT_SECONDS=${SCHOOL_WAIT_SECONDS:-120}
KEEP_BACKUPS=10
SERVICES=(api web)

say() { echo "== $(date -Is) $*"; echo "$*" >&3 || true; }
fail() { say "FAILED: $*"; exit 1; }

umask 077
exec 3>&1 >>"$LOG" 2>&1 </dev/null
trap 'say "FAILED at line $LINENO, details are in the log on the server"' ERR
# The deploy goes on if the connection is lost.
trap '' HUP PIPE

commit=${SSH_ORIGINAL_COMMAND:-${1:-}}
[[ $commit =~ ^[0-9a-f]{40}$ ]] || fail "expected a full commit hash"

exec 9>"$LOCK"
flock -w 900 9 || fail "another deploy is still running"

cd "$DIR"
git fetch -q origin main
git merge-base --is-ancestor "$commit" origin/main || fail "the commit is not in main"
current=$(git rev-parse HEAD)
if [[ $commit != "$current" ]] && git merge-base --is-ancestor "$commit" "$current"; then
    say "A newer version is already deployed"
    exit 0
fi

# Docker may delete an image as soon as the build takes its name away, so it gets another.
declare -A image previous
for service in "${SERVICES[@]}"; do
    image[$service]=$(docker inspect -f '{{.Config.Image}}' "$service")
    previous[$service]=$(docker inspect -f '{{.Image}}' "$service")
    docker tag "${previous[$service]}" "${image[$service]}:before-deploy"
done

go_back() {
    local service
    for service in "${SERVICES[@]}"; do
        docker tag "${previous[$service]}" "${image[$service]}:latest"
    done
    # Not --hard: the server has edits of its own, such as the sites in Caddyfile.
    git reset -q --keep "$current"
}

start() { docker compose up -d --no-build --no-deps "${SERVICES[@]}"; }

# Through web, the way a visitor comes: the page itself and an answer of the API.
answers() {
    local end=$((SECONDS + WAIT_SECONDS))
    until docker compose exec -T web wget -q -T 5 -O /dev/null http://127.0.0.1/next/ &&
        docker compose exec -T web wget -q -T 5 -O /dev/null http://127.0.0.1/static/mc-api.json; do
        ((SECONDS < end)) || return 1
        sleep 1
    done
}

say "Building ${commit:0:7}"
# The containers must be able to read the files.
(umask 022 && git merge -q --ff-only "$commit") ||
    fail "the commit changes a file that was edited on the server, the site is unchanged"
docker compose build "${SERVICES[@]}" || { go_back; fail "the images were not built, the site is unchanged"; }

say "Backing up the database"
mkdir -p "$BACKUPS"
backup="$BACKUPS/school-$(date +%Y%m%d-%H%M%S)-before-${commit:0:7}.dump"
docker compose exec -T db pg_dump -U mcide -Fc mcide >"$backup" ||
    { rm -f "$backup"; go_back; fail "no backup, the site is unchanged"; }
find "$BACKUPS" -name 'school-2*.dump' | sort -r | tail -n +$((KEEP_BACKUPS + 1)) | xargs -r rm --

say "Applying migrations"
docker compose run --rm --no-deps -T api alembic upgrade head ||
    { go_back; fail "migrations were not applied, the site is unchanged"; }

say "Starting the new version"
if ! { start && answers; }; then
    docker compose logs --tail 100 "${SERVICES[@]}" || true
    go_back
    { start && answers; } || fail "neither the new nor the previous version starts"
    fail "the new version does not start, the previous one is back"
fi

# Kept for a manual rollback; the image it replaces is no longer needed.
for service in "${SERVICES[@]}"; do
    name=${image[$service]}
    if [[ ${previous[$service]} != "$(docker inspect -f '{{.Image}}' "$service")" ]]; then
        older=$(docker image inspect -f '{{.Id}}' "$name:previous" 2>/dev/null || true)
        docker tag "${previous[$service]}" "$name:previous"
        if [[ -n $older && $older != "${previous[$service]}" ]]; then docker image rm "$older" || true; fi
    fi
    docker image rm "$name:before-deploy" || true
done

if ! git diff --quiet "$current" "$commit" -- plugin docker-compose.yml assets; then
    say "::warning::The Minecraft plugin or docker-compose.yml changed: update them by hand (docs/deploy.md)"
fi
say "Deployed ${commit:0:7}"
