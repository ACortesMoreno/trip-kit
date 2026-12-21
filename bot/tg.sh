#!/bin/bash
# Sends a message to your own Telegram chat through the bot, e.g. from an agent on your laptop:
#   bash bot/tg.sh "Your AVE tickets are in this chat"
# Needs TELEGRAM_TOKEN (or a macOS keychain item, see below) and TELEGRAM_CHAT_ID.
# macOS: security add-generic-password -a trip-bot -s telegram-token -w   (paste the token when asked)
T=${TELEGRAM_TOKEN:-$(security find-generic-password -a trip-bot -s telegram-token -w 2>/dev/null)}
: "${T:?Set TELEGRAM_TOKEN or store it in the keychain}" "${TELEGRAM_CHAT_ID:?Set TELEGRAM_CHAT_ID}"
curl -s -o /dev/null -w '%{http_code}\n' "https://api.telegram.org/bot$T/sendMessage" \
  --data-urlencode chat_id="$TELEGRAM_CHAT_ID" --data-urlencode "text=$1"
