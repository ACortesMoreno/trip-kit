# Trip Kit ✈️

*[Leer en español](README.es.md)*

A kit for planning and running a trip with an AI agent: from the first questions to the last
cancelled reservation, including travelling with an assistance dog or a health condition.

- **Rules for the agent, by phase** ([AGENTS.md](AGENTS.md)): kickoff questions, how to find the cheapest real route,
  booking discipline, verifying every place, keeping the plan true during the trip, and wrapping up.
  They work with Claude Code, Codex or any coding agent that reads `AGENTS.md`.
- **A trip app for your phones** ([app/](app/)): an offline PWA with the itinerary, bookings, transport,
  a "today" view with countdowns, phrases with voice, dog rules per venue, an SOS medical sheet and
  documents that never leave the phone. No build step, no backend: one `data.js` describes the trip,
  and the agent writes it for you.
- **An assistant in your pocket:** a Claude Project (no setup), or a Telegram bot ([bot/](bot/)) running Claude Code on your own server.

## The phases
```
0 Kickoff ─▶ 1 Research ─▶ 2 Booking ─▶ 3 Itinerary ─▶ 4 Travel tools ─▶ 5 On the trip ─▶ 6 Wrap-up
 questions    cheapest       pay, record,   verified       app + phone        weather, changes,   shut down,
 once         door to door   alarms         day by day     assistant          tickets, directions lessons
```
Some rules from [phase 1](phases/1-research.md): compare one-way tickets against multi-city (it can be
several times cheaper), price everything door to door, protect connections between separate tickets
with buffers and flexible fares, sleep where the transport is, and never pay in your home currency at checkout.

## Quick start (no server)
1. Clone the repo and open it with your agent (e.g. `claude` in the folder).
2. Ask: *"Let's plan a trip. Start with phase 0."* The agent creates your `travelers.md` from
   `travelers.example.md`, asks everything it needs in one message, and goes phase by phase.
3. When the plan is ready, it fills in `app/data.js`. Publish the app privately with Cloudflare Pages + Access and create a Claude Project
   for the phone assistant ([phase 4](phases/4-travel-tools.md)).

To look at the app locally: `cd app && python3 -m http.server 8000` and open `http://localhost:8000`.
It says "Viaje sin planificar" until the agent fills in `data.js`.

## Privacy
- `travelers.md`, `trips/`, `app/docs/` and `app/audio/` are git-ignored: your personal data stays on your machine.
- `app/data.js` will hold booking codes. Never serve it publicly: put the app behind Cloudflare Access or Tailscale, or keep the codes out of it.
  If you fork this repo publicly, do not commit your filled-in `data.js`.
- Documents and medical notes you add in the app are stored only on that phone.

## Credits
Built during a real trip by two humans, one assistance dog and Claude.
[pdf.js](https://github.com/mozilla/pdf.js) (Apache 2.0) is bundled in `app/vendor/pdfjs`.
License: [MIT](LICENSE).
