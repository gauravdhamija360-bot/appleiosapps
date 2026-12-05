#!/usr/bin/env bash
# Deploy appleiosapps.com from this Mac to the shared pdfcreations.com server.
#   ./deploy/deploy-live.sh
# Uploads the code and deploy/.env.production (as the server's .env), then rebuilds the stack.
set -euo pipefail

SERVER="root@50.6.198.98"
REMOTE_DIR="/srv/sites/appleiosapps"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="$ROOT/deploy/.env.production"

[ -f "$ENV_FILE" ] || { echo "Missing $ENV_FILE"; exit 1; }

# The server's firewall rate-limits SSH, so every step reuses one connection.
SSH_OPTS=(-o ControlMaster=auto -o "ControlPath=$HOME/.ssh/cm-%C" -o ControlPersist=10m -o ConnectTimeout=15)
ssh "${SSH_OPTS[@]}" "$SERVER" "mkdir -p $REMOTE_DIR /srv/data/appleiosapps/postgres"

echo "→ Uploading code"
rsync -az --delete -e "ssh ${SSH_OPTS[*]}" \
  --exclude node_modules --exclude dist --exclude .env --exclude 'deploy/.env.production' \
  --exclude .DS_Store --exclude .git --exclude '*.dmg' --exclude '*.mp4' --exclude android-admin \
  "$ROOT/" "$SERVER:$REMOTE_DIR/"

echo "→ Uploading production settings"
ssh "${SSH_OPTS[@]}" "$SERVER" "[ -f $REMOTE_DIR/.env ] && cp $REMOTE_DIR/.env $REMOTE_DIR/.env.bak-\$(date +%Y%m%d-%H%M%S) || true"
scp "${SSH_OPTS[@]}" -q "$ENV_FILE" "$SERVER:$REMOTE_DIR/.env"
ssh "${SSH_OPTS[@]}" "$SERVER" "chmod 600 $REMOTE_DIR/.env"

echo "→ Building and starting containers (this takes a few minutes on the 1-CPU server)"
ssh "${SSH_OPTS[@]}" "$SERVER" "cd $REMOTE_DIR && nice -n 10 docker compose -p appleiosapps --env-file .env -f deploy/docker-compose.prod.yml up -d --build --remove-orphans && docker image prune -f >/dev/null"

echo "→ Status"
ssh "${SSH_OPTS[@]}" "$SERVER" "docker compose -p appleiosapps --env-file $REMOTE_DIR/.env -f $REMOTE_DIR/deploy/docker-compose.prod.yml ps"
echo "Done: https://appleiosapps.com"
