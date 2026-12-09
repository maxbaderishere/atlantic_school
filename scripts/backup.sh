#!/usr/bin/env bash
# Backup of the school database and the Minecraft world.
# Run from the repository root: ./scripts/backup.sh
# Result: backups/<yyyy-MM-dd_HHmmss>/{mcide.dump, mc.tar.gz}. See docs/deploy.md ("Backups").
set -euo pipefail

dir="backups/$(date +%Y-%m-%d_%H%M%S)"
mkdir -p "$dir"

save_on() {
    docker compose exec -T mc rcon-cli save-on || echo "Could not turn autosave back on: run 'docker compose exec mc rcon-cli save-on'" >&2
}

# Database: dump inside the container, then copy the file out.
docker compose exec -T db pg_dump -U mcide -d mcide -Fc -f /tmp/mcide.dump
docker compose cp db:/tmp/mcide.dump "$dir/mcide.dump"
docker compose exec -T db rm -f /tmp/mcide.dump

# World: stop autosave and flush to disk; autosave comes back on whatever happens next.
docker compose exec -T mc rcon-cli save-off
trap save_on EXIT
docker compose exec -T mc rcon-cli save-all flush
tar czf "$dir/mc.tar.gz" mc

echo "Backup saved to $dir"
ls -lh "$dir"
