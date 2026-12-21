#!/bin/bash
# Publish the app to your own server with rsync over SSH.
#
# data.js contains booking codes: serve it ONLY privately (e.g. a Tailscale-only
# HTTPS endpoint, or behind an access login). Never on public hosting.
#
# Usage:
#   DEPLOY_HOST=user@my-server DEPLOY_PATH=/srv/trip \
#   PUBLIC_URL=https://my-server.my-tailnet.ts.net:8002/ \
#   bash tools/deploy.sh
#
# Required:
#   DEPLOY_HOST     SSH destination (user@host or an ~/.ssh/config alias)
#   DEPLOY_PATH     directory on the server that your web server serves
# Optional:
#   PUBLIC_URL      URL where the app is served; used to check that data.js is reachable
#   BOT_WORK_PATH   extra directory on the server that gets a copy of data.js (e.g. a chat bot)
set -euo pipefail
cd "$(dirname "$0")/.."

missing=()
[ -n "${DEPLOY_HOST:-}" ] || missing+=(DEPLOY_HOST)
[ -n "${DEPLOY_PATH:-}" ] || missing+=(DEPLOY_PATH)
if [ ${#missing[@]} -gt 0 ]; then
  echo "deploy.sh: missing ${missing[*]}." >&2
  echo "Example: DEPLOY_HOST=user@my-server DEPLOY_PATH=/srv/trip PUBLIC_URL=https://my-server/ bash tools/deploy.sh" >&2
  exit 1
fi

# Checks data.js, regenerates calendario.ics and bumps the service worker version.
bash tools/release.sh

rsync -a --delete --exclude .git --exclude tools --exclude README.md --exclude .DS_Store ./ "$DEPLOY_HOST:${DEPLOY_PATH%/}/"

if [ -n "${PUBLIC_URL:-}" ]; then
  curl -fsS -o /dev/null "${PUBLIC_URL%/}/data.js" && echo "Published: $PUBLIC_URL"
else
  echo "Published to $DEPLOY_HOST:$DEPLOY_PATH (set PUBLIC_URL to check it is reachable)"
fi

if [ -n "${BOT_WORK_PATH:-}" ]; then
  rsync -a data.js "$DEPLOY_HOST:${BOT_WORK_PATH%/}/" || echo "Warning: could not copy data.js to $BOT_WORK_PATH" >&2
fi
