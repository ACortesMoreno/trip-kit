# Trip bot (Telegram + Claude Code)

A tiny Telegram bot (one Node file, no dependencies) so you can ask an AI about your trip from your
phone, with photos, while your laptop stays home. Each message runs `claude -p` (Claude Code in
non-interactive mode) inside a folder that holds the trip context (`context/CLAUDE.md`) and a copy of
the app's `data.js`. The agent can read those files and search the web. It cannot run shell
commands or edit anything, so the bot cannot change your plan or leak files outside `/work`.

Features
- Text and photos (menus, signs, tickets, a departures board…). Photos are deleted after 7 days.
- One Claude session per chat, resumed between messages; `/nuevo` starts from scratch.
- Pairing: only people who send `/start <PAIR_CODE>` get answers (max `MAX_USERS`, default 2).
- Works in a group with both travellers (disable privacy mode in BotFather); `/silencio` = answer only when mentioned or replied to, `/todo` = answer everything.
- Messages starting with `mac:` are not answered: they are appended to `/data/inbox.jsonl` so an agent on your laptop can pick them up over ssh and answer with `tg.sh`.

## Setup
1. Create a bot with [@BotFather](https://t.me/BotFather) (`/newbot`) and keep the token.
2. On a server with Docker (a small VPS is enough: the container is limited to 1 GB), create
   `/opt/trip-bot/bot.env` (owner root, mode 600):
   ```
   TELEGRAM_TOKEN=123456:ABC...
   ANTHROPIC_API_KEY=sk-ant-...      # or CLAUDE_CODE_OAUTH_TOKEN=... (see note below)
   PAIR_CODE=pick-a-random-word
   MAX_USERS=2
   CLAUDE_MODEL=sonnet
   ```
3. Write `context/CLAUDE.md` for your trip (start from the template in this folder).
4. From your laptop: `DEPLOY_HOST=user@your-server bash bot/deploy.sh`.
   After every change to the plan: `DEPLOY_HOST=user@your-server bash bot/deploy.sh context`.
5. In Telegram, send `/start <PAIR_CODE>` to the bot.

**Auth note:** an Anthropic API key (`ANTHROPIC_API_KEY`) is the straightforward option and is billed
per use. Claude Code also accepts a subscription token (`claude setup-token` → `CLAUDE_CODE_OAUTH_TOKEN`);
check Anthropic's current terms before using a personal subscription for an always-on bot.

## Shut it down after the trip
`sudo docker rm -f trip-bot && sudo docker rmi trip-bot && sudo rm -rf /opt/trip-bot`, then revoke the token
in BotFather (`/revoke`). The bot name is kept, so you can reuse it next time with a new token.
