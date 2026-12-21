#!/bin/bash
# Deploys the Telegram trip bot to a server with Docker (container "trip-bot").
# Usage:  DEPLOY_HOST=user@host bash bot/deploy.sh            → code + context + restart
#         DEPLOY_HOST=user@host bash bot/deploy.sh context    → only context/CLAUDE.md and data.js (no restart)
# Optional: BOT_DIR (default /opt/trip-bot), DATA_JS (default ../app/data.js).
# Secrets live on the server in $BOT_DIR/bot.env (root, 600), never here. See bot/README.md.
set -e
cd "$(dirname "$0")"
H=${DEPLOY_HOST:?Set DEPLOY_HOST=user@host (ssh target)}
D=${BOT_DIR:-/opt/trip-bot}
DATA_JS=${DATA_JS:-../app/data.js}
ssh "$H" "sudo mkdir -p $D/work $D/data && sudo chown \$(id -un):\$(id -gn) $D $D/work && sudo chown 1000:1000 $D/data"
rsync -a context/CLAUDE.md "$DATA_JS" "$H:$D/work/"
[ "$1" = context ] && { echo "Context updated"; exit 0; }
ssh "$H" "sudo test -f $D/bot.env" || { echo "Missing $D/bot.env on the server (see bot/README.md)"; exit 1; }
rsync -a bot.mjs Dockerfile "$H:$D/"
ssh "$H" "cd $D && sudo docker build -q -t trip-bot . >/dev/null \
  && (sudo docker rm -f trip-bot >/dev/null 2>&1 || true) \
  && sudo docker run -d --name trip-bot --restart unless-stopped --memory 1g \
       --env-file $D/bot.env -v $D/work:/work:ro -v $D/data:/data trip-bot >/dev/null \
  && sleep 3 && sudo docker logs --tail 5 trip-bot"
