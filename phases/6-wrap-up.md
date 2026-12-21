# Phase 6 — Wrap-up: close everything and learn

## Shut down what is running
- **Level 1:** delete the Cloudflare Pages project (or at least remove `data.js`), and the Access application. Archive or delete the Claude Project.
- **Level 2:** stop and remove the bot container and its data folder, stop serving the app, delete
  the folder, revoke any node sharing (Tailscale) and the bot token (BotFather `/revoke`). If you
  document your servers somewhere, update that too.

## Archive the trip
Move `app/data.js`, the assistant context and your bookings list to `trips/<yyyy-mm-destination>/`.
Personal document scans stay out of the repository.

## Update `travelers.md` with what you learned
The most valuable part of the kit grows here:
- What accepted the animal (airline, train, hotel, museum), what refused it, what each one charged.
- Preferences that showed up ("prefer to go straight to the airport with luggage", "skip expensive breakfasts").
- Mistakes the planner made, turned into rules (add them to `AGENTS.md` if they apply to every trip).
- Things to prepare earlier next time (a pet carrier, a passport, an international driving permit).
