# Phase 0 — Kickoff: get the context once

Goal: know enough to plan without asking again mid-way. One message, grouped questions, only what is missing.

## 1. Read before asking
- `travelers.md` (copy of `travelers.example.md` filled in by the user): who travels, documents,
  animals, health, money rules, preferences, lessons from past trips.
- Past trips in `trips/` (if any) and your own memory.
Never ask something that is already written there; ask only to confirm what may have changed
(a passport renewed, the dog's weight, a new medication).

## 2. Ask everything in one message
Group the questions, number them, and offer sensible defaults so the user can answer "1 ok, 2 Lisbon, 3 yes…".

**Who and when**
- Who is travelling (people, children, animals)? Same people as last time?
- Exact dates or a window? How many nights? Any fixed date (event, ticket, work)?
- Departure and return city? Is a one-way open-jaw (arrive in A, leave from B) acceptable?

**Where and how**
- Destination, or should I propose options? Anything that is a must?
- Pace: relaxed or intense? Walking tolerance with luggage?
- Approximate total budget, and what counts (flights, sleeping, food, entries)?

**Documents**
- Does the trip leave your visa-free area? If so: passport for everyone, visa / ETA / ESTA, and how many months of validity are left?
- Does any document expire before the return date?

**Animals (if any)**
- Does the animal travel? Current weight and carrier size?
- Pet or assistance animal? Which certificate, and is the certifier in ADI/IGDF? Vaccines, EU pet passport, rules of the destination country?

**Health**
- Anything that affects the plan: medication in the cabin, fridge, meal times, mobility, allergies?

**Transport and sleeping**
- Carry-on only, or checked bags?
- Preferred or avoided airlines, trains, night buses? Loyalty numbers to add?
- Hotel, apartment with kitchen, hostel? Is free cancellation a must?

**Tools**
- Do you want the trip app on your phones? Private hosting (Phase 4)?
- Do you want an assistant on your phones: a Claude Project (no setup) or the Telegram bot (needs a server)?
- Which email receives the bookings? Who presses "pay" (by default, always the user)?

## 3. Write it down
Update `travelers.md` with anything new, then summarise the brief in 5–10 lines (dates, people,
constraints, budget, must-haves) and ask for a quick "ok" before Phase 1.
