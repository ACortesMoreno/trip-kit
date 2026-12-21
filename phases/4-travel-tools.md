# Phase 4 — Travel tools: the app on your phones and an assistant in your pocket

Two levels. **Level 1 needs no server** and is enough for most people. Level 2 is the advanced setup: a small VPS running the Telegram bot, with everything private behind Tailscale.

| | Level 1 — no server (recommended) | Level 2 — your own server |
|---|---|---|
| Trip app | Cloudflare Pages + Cloudflare Access (login with a one-time code sent by email) | Any server, private through Tailscale |
| Assistant on the phone | A **Claude Project** in the Claude mobile app | The **Telegram bot** in `bot/` (Claude Code on the server) |
| Shared chat for both travellers | No (each person uses their own Claude account) | Yes (a Telegram group with the bot) |
| Agent can message you (tickets, alerts) | No | Yes (`bot/tg.sh`) |
| Setup time | ~20 min | ~1–2 h, plus server upkeep |
| Cost | Free tiers + your Claude plan | VPS + API usage or plan |

## The trip app (both levels)
`app/` is a static, offline-first web app (PWA): no server code, no database. All trip data lives in
`app/data.js`; what you add on the phone (document photos, expenses, ticked checklist items, medical
notes) stays **only on that phone**. See `app/README.md` for the features and the `data.js` format.

**Privacy first:** `data.js` usually contains booking codes and PINs. Never put it on public hosting.
Either protect the site (below), or keep codes out of `data.js` and save them on the phones.

### Level 1: Cloudflare Pages + Access
1. Create a free Cloudflare account. Deploy the folder:
   `npx wrangler pages deploy app --project-name my-trip` (you get `https://my-trip.pages.dev`).
2. In **Zero Trust → Access → Applications**, add a *self-hosted* application for `my-trip.pages.dev`
   (and `*.my-trip.pages.dev`, which covers preview URLs). Add a policy that allows only your emails, and use the **one-time PIN** login method.
   The free Zero Trust plan covers up to 50 users. Check Cloudflare's current docs, because the menus change.
3. Open the URL on each phone, enter the email code once, then "Add to Home Screen" (iPhone: Safari →
   Share; Android: Chrome → Install app). The app keeps working offline.
4. After every change: `bash app/tools/release.sh` and deploy again.

### Level 2: your own server + Tailscale
Serve `app/` as static files only inside your tailnet (e.g. `tailscale serve --https=8002 /srv/trip`),
and deploy with `DEPLOY_HOST=user@server DEPLOY_PATH=/srv/trip bash app/tools/deploy.sh`.
Every phone needs Tailscale. A travel companion can get access by sharing the node with their account; revoke the share after the trip.

## The assistant on the phone

### Level 1: a Claude Project (no setup)
1. In Claude (web or app) create a Project called after the trip.
2. **Instructions:** paste `bot/context/CLAUDE.md` filled in for this trip. Its "caveman mode" rules
   (short answers, verify before recommending, check data.js before saying no) are what make it useful on the street.
3. **Files:** upload `app/data.js` (and optionally the dog certificate, but only what you are comfortable storing there).
4. Turn on web search. On the phone, open the Project and ask, with photos: menus, signs,
   departure boards, "what ticket do we need to the airport?".
5. When the plan changes, replace `data.js` in the Project.

### Level 2: the Telegram bot
See `bot/README.md`. Main advantages: one shared group chat for both travellers, and your planning
agent on the laptop can push tickets and notices to the phones (`bot/tg.sh`).

## Before leaving home
- Both phones have the app installed and opened once (so it caches everything for offline use).
- Tickets and boarding passes are on the phones (PDF or screenshots of the QR codes).
- Documents: photos of IDs and the animal's certificate saved in the app (they stay on the phone).
- Phone data roaming checked; offline maps of each city downloaded.
