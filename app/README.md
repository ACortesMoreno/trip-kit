# Trip Kit · travel app (PWA)

An installable, offline-first web app for one trip. Vanilla JavaScript, no build step,
no backend and no database: the whole trip lives in `data.js`, and whatever travellers add
on their phones (documents, expenses, checklist ticks, medical notes) stays on that phone.

The UI is in Spanish. The bundled `data.js` is an empty template: the planning agent fills it in
during phase 3. Until then the app shows "Viaje sin planificar".

Install on a phone: open the URL, then **iPhone:** Safari → Share → "Add to Home Screen";
**Android:** Chrome → "Install app". After the first visit with a connection it works offline.

## Files

| File | What it is |
| --- | --- |
| `index.html`, `styles.css`, `app.js` | The app (shell, styles, all views and logic) |
| `data.js` | `window.TRIP = {...}`: the single source of truth of the trip |
| `sw.js` | Service worker: precaches `SHELL`, network-first with 3 s timeout, audio range requests |
| `manifest.json`, `icons/` | PWA manifest and icons |
| `calendario.ics` | Calendar alarms, generated from `data.js` by `tools/ics.js` |
| `vendor/pdfjs/` | pdf.js (Apache-2.0) to view PDFs offline |
| `tools/release.sh` | Checks everything, regenerates the `.ics`, bumps the SW version |
| `tools/check-plan.js` | Warns about long jumps between consecutive stops of a day |
| `tools/deploy.sh` | `release.sh` + rsync to your server (configured with env vars) |

## Sections

1. **Hoy (Today)** changes with the moment of the trip:
   - countdown before departure; during the trip, what is on now and what comes next;
   - an airport card when a flight leaves in less than 8 h (booking code, boarding time,
     boarding pass one tap away, flight status, connection time, security tips); same for the train (4 h);
   - quick tiles: current hotel (call, directions, address for the taxi), "show the taxi driver"
     for the next move, dog phrase in the local language, SOS sheet, 112, next flight/documents;
   - tasks that are due (check-ins, tickets to buy…), packing progress, weather of the current city.
2. **Plan**: day by day with times, directions (Google or Apple Maps), walking route of the day,
   map on demand, photos search, and a turn timer for visits where the dog may not get in.
3. **Reservas (Bookings)**: flights (per leg status, boarding passes attached to a leg), hotels
   (booking number, PIN, check-in/out, cancellation, notes), train, luggage allowance.
4. **Docs**: photos and PDFs saved on the phone (IndexedDB), own PDF viewer (pdf.js, offline),
   thumbnails, link a document to a flight leg or the train, share them all to the other phone.
5. **Más (More)**: search across the whole trip; SOS medical sheet in several languages with
   local-only notes; contacts by city; what to do if something goes wrong; transport per segment;
   dog rules per venue + phrases; phrases with voice; high tide (optional, `tides`); checklist and packing;
   weather for all cities (Open-Meteo); expenses split between travellers (export/import between
   phones, merged without overwriting); calendar alarms; settings (maps app, backup).

## Testing at a given moment

Add `?now=YYYY-MM-DDTHH:MM` (trip local time) to the URL, e.g.
`http://localhost:8000/?now=2027-05-03T06:00` to see the airport card a few hours before a
flight, or a moment just before the train for the train card. Everything time-dependent (Today, tasks, the
current stage, hotel, language) uses that moment.

```sh
cd app && python3 -m http.server 8000
```

## data.js structure

All times are local trip time, `YYYY-MM-DDTHH:MM`, in a single fixed offset (`tzOffset`).

| Key | Meaning |
| --- | --- |
| `title` | Trip name (page title) |
| `start`, `end` | Trip start/end; drive the countdown and the "back home" state |
| `travellers` | Names. Used for document categories, expenses, turns, tickets |
| `dog` | Dog's name. Optional: without it, every dog feature (phrases tile, dog page, turns, "waiting" hints, dog lines in bookings) disappears |
| `sosPerson` | Who the SOS medical sheet is for. Optional: without it (or without `sos`) there is no SOS |
| `audio` | `true` if recorded audio files exist (see Audio). Default: browser speech synthesis |
| `tzOffset` | Fixed UTC offset of the whole trip, e.g. `'+01:00'` (no DST change inside a trip) |
| `updated` | Free text shown on Today: tells which phone has the latest data |
| `stages` | Ordered list `{ until, lang, wx, where, contacts? }`: until when each stage lasts, local language (dog phrase, taxi sheet, SOS), city for the weather, place label, contact group opened first |
| `cities` | `{ key: { name, lat, lon, from, to } }`. Insertion order = order in the Weather page (or set `cityOrder: [...]`) |
| `docs` | Optional preloaded documents `{ id, name, cat, file, type, size, leg?, thumb? }` from a `docs/` folder. |
| `hotels` | `{ id, city, name, area, from, to, nights, arrive, until, address, phone, booking, ref, pin?, room, price, checkin, checkout, cancel, photos?, dryer?, notes[] }`. `arrive`–`until` is when it counts as "current hotel" |
| `flights` | Bookings `{ id (booking code), date, price, tickets{name: number}, dog?, legs[{ no, from, fromName, fromT, dep, to, toName, toT, arr, plane }], note }` |
| `fare` | Airline fare: `{ airline, name, incl[], excl[], rules[], phone, checkin (URL), manage (URL) }` |
| `train` | Optional single train `{ id, date, no ('AVE 02196': first word = kind), operator, from, fromCity, fromCode, to, toCode, station (for maps), dep, arr, fare, dog, seats, note, price, phone }` |
| `days` | `[{ date, city, title, weather, items[] }]`. Item: `{ t, end?, type (flight, train, hotel, visit, food, move, note), title, text?, place? (maps query), ll? [lat, lon] (day map/route), ref? (flight id, hotel id or train id), taxi?/taxiShort? (address for the driver), turns? + wait? (dog may not enter: turn timer and where to wait), photo?, link? }` |
| `contacts` | `{ group, name, phone?, email?, note?, place?, urgent? }`. Groups match `stages[].where` (or `contacts`) plus `'Siempre'` |
| `ifWrong` | HTML strings: what to do if something goes wrong |
| `dogRules` | `{ where, ok ('sí' or '?'), text }`: can the dog enter, per venue/transport |
| `dogCarry` | What to always carry for the dog |
| `security` | Airport security tips (dog, insulin…) |
| `transport` | Per segment `{ title, when, lang, to?, taxi?, main, alt[], tip?, link? }` |
| `tides` | Optional high-water info `{ city, intro, levels[[cm, text]], tips[], link }` |
| `sos` | SOS sentences, one object per sentence with a key per language (`es`, `it`, `fr`, `en`…) |
| `toHere` | "Please take me here:" per language, for the taxi sheet |
| `phrases` | `{ es, it, fr, en, dog?, extra? }`. The languages present here become the language buttons. `dog: true` = dog phrase; the first one is the big "dog" sheet, and the one with `extra: true` is shown under it |
| `expensesNote` | Optional fixed note under Expenses (what was paid before the trip) |
| `checklist` | `{ id, group, text, at?, due?, hide?, done?, link?, linkLabel? }`. Group `'Maleta'` = packing; `'Antes de salir'` = before departure. `at`: shows on Today from then; `due`: deadline; `hide`: stops showing |
| `alarms` | `{ at, title, before (minutes), end?, place? }` → `calendario.ics` |
| `links` | `{ name, url }` useful links |

## Release and deploy

1. Edit `data.js` and update `updated`.
2. `bash tools/release.sh`: checks syntax, regenerates `calendario.ics`, runs `check-plan.js`,
   verifies every `SHELL` entry exists, and bumps `VERSION` in `sw.js` so phones update.
   It needs no network.
3. Publish the folder to a private HTTPS server. With `tools/deploy.sh`:

   ```sh
   DEPLOY_HOST=user@my-server DEPLOY_PATH=/srv/trip PUBLIC_URL=https://my-server.tailnet.ts.net:8002/ \
     bash tools/deploy.sh
   ```

   `BOT_WORK_PATH` (optional) also copies `data.js` to another directory on the server.
   Phones pick up the new version the next time the app is opened with a connection.

## Documents

Documents are added in the Docs tab and stored **only on that phone** (IndexedDB); they are
never uploaded. Use "Pasar al otro móvil" to share them to the other phone. On iPhone, add them
from the installed app, not from Safari (separate storage).

Optionally you can ship documents inside the app: put them in `docs/` (plus a `-th.jpg`
thumbnail next to each), list them in `data.js` `docs`, and add the files to `SHELL` in `sw.js`
(`release.sh` checks this). Only do this on a private deployment.

## Audio

"Escuchar" uses the browser's speech synthesis. For better voices you can record files
(e.g. with a TTS service): `audio/<lang>/p<n>.mp3`, where `n` is the index in `phrases`, and
`audio/<lang>/sos.mp3` with all SOS sentences; then set `audio: true`. Missing files fall back
to speech synthesis. The service worker caches each file the first time it is played (and serves
range requests for Safari); to have them offline from the start, add them to `SHELL`.

## Privacy

- `data.js` contains booking codes, hotel PINs, ticket numbers and travellers' names. Serve it
  only privately: e.g. Tailscale Serve inside your tailnet, or behind an access login (such as
  Cloudflare Access). Never on public hosting, and never commit a real trip to a public repo.
- Never put card numbers or passwords in `data.js`.
- Documents, expenses, checklist state and SOS medical notes stay on the device
  (IndexedDB / localStorage). Weather comes from Open-Meteo (city coordinates only); maps,
  photos and flight status open external sites only when tapped.
