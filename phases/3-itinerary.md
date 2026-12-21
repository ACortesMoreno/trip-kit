# Phase 3 — Itinerary: day by day, every place verified

Goal: a realistic day-by-day plan in `data.js` (`days`), where every place has been checked and fits the route.

`app/data.js` starts as an empty template. Fill in its keys (documented in `app/README.md`) as the plan
firms up: stages, cities, hotels, flights and train first, then days, contacts, phrases, checklist and alarms.

## Build each day in this order
1. **Fixed times:** flights, trains, timed entries, the boat, the table you booked.
2. **Travel between them,** with real times (maps + transit apps) and a buffer for luggage, security queues and the animal.
3. **The visits** around them: one big thing in the morning, one in the afternoon, plus walking areas.
4. **Meals on the route:** breakfast near the hotel or the first stop; lunch near the midday visit.
5. **A plan B** for each outdoor block (rain, closures, the dog not allowed in).

## Before any place goes into the plan (restaurant, café, museum, shop, market, boat…)
Check with sources from the **current year**:
1. **It still exists and is the same business.** Not closed, sold or turned into something else.
   Search the name plus the current year, recent reviews, company registers, "permanently closed"
   notices. 
2. **It opens that weekday at that time,** including holidays and seasonal closures. Compute the
   weekday from the date; do not guess it. 
3. **Current price.** Old reels and articles are short; look for the current menu or recent reviews.
4. **Animal policy,** if it is an indoor place. A direct email confirmation beats the FAQ.
5. **Real rating** (score and number of reviews). If it is weak, say so in the text.
If something cannot be confirmed, say so in the app text and do not make it the main plan; use a confirmed plan B instead.

## Fit in the route
- **No detours just to eat.** The place must be on the way or a few minutes from it. If it means
  leaving the metro and entering again (a new ticket), say so and do not make it the main option.
- Do not repeat the same type of meal on the same day.
- Check that every block arrives in time for the next fixed time.
- Remove what is already done, and the plan Bs that depended on it.
- When asked for a place, pick a concrete one ("Bakery X, 2 min from the metro"), not "any bakery".

## Before contradicting something in the plan
Look first at what is already confirmed in `data.js` (`dogRules`, `contacts`, booking notes) and in
the saved emails. A direct confirmation from the place beats its generic FAQ or a reseller.

## Travelling with an assistance dog: plan for "no"
- For places that may refuse the dog, plan **turns**: one person goes in while the other waits
  outside with the dog, then they swap (the app has a timer for this). The person with the medical
  condition goes first, with their kit.
- Keep the certificate on the phone and on paper; the app has a "show certificate" button and a phrase in the local language.

## When you edit data.js
- Back it up first; edit by exact replacement; check the syntax
  (`node -e "const vm=require('vm');vm.runInNewContext(require('fs').readFileSync('app/data.js','utf8'),{window:{},self:{},globalThis:{}})"`).
- If a time changes, check the `alarms` and the `checklist` too.
- Update the assistant's context (Claude Project instructions or `bot/context/CLAUDE.md`) at the same time, and redeploy both.
- If you made a mistake, fix it everywhere (app, assistant, alarms), and check whether the same mistake affects other days.
