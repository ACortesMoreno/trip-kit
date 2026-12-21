# Phase 5 — On the trip: keep the plan true

Goal: the plan in the app matches reality every evening, and the travellers know exactly what to do next.

## Every evening (or when asked)
- **Weather for tomorrow:** hourly rain, wind, and for views the cloud base. If an indoor day and an
  outdoor day can be swapped, propose the swap with the reason. Only change the plan after the user agrees.
- **Tomorrow's fixed times:** what needs buying today (timed entries), check-in openings, alarms.
- **Strikes, closures, holidays** for tomorrow's places.

## When the plan changes
Change it everywhere at once: `data.js` (days, alarms, checklist), the assistant context, then
deploy. Tell the travellers in one short message what changed and what is still unconfirmed.
If they skip a stop ("we go straight to the airport"), remove it and recompute tickets and times.

## Transport tickets: think per journey
- A metro ticket covers one journey: leaving the network (to visit a market, for example) means a new ticket for the next leg.
- Airport links often need a special airport ticket that covers the whole journey, transfers included; a normal single ticket may not be valid.
- Rechargeable transport cards can be reused, and the ticket usually costs the same on the card or in the official
  app. But a card holding unused single tickets may refuse a different product: use them up first or buy in the app.
- Give step-by-step directions when asked: line, **direction (terminus name)**, number of stops, where to change, which exit or terminal.

## Airports, stations and checks
- Security with medication: keep it apart and say what it is ("medicines, diabetes"). More than 100 ml of liquid medication is allowed when you declare it.
- Arrive early on Sundays and in holiday periods: security queues of over 1 h happen.
- Trains: access to the platform may close 2 minutes before departure (Spain), and there is a luggage scanner at big stations.
- Show the **ticket with the QR code** plus ID. The purchase confirmation is not a ticket.

## Answering on the move
Short. One line if possible: time, price, line, address, code. Concrete phrases in the local
language when they need to ask for something. Search for current data instead of guessing, and say when something is not confirmed.
