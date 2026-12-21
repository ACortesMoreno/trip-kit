# Phase 2 — Booking: buy it, write it down, set the alarms

Goal: everything from the chosen option is booked, and every booking is recorded in `data.js` the moment it is confirmed.

## Rules
- **The user presses the final "pay" or "confirm" button**, and ticks legal terms boxes, unless they
  delegate a specific action explicitly ("do the check-in, accept the dog notice"). The delegation
  covers that action only.
- **Never store card data**: not in files, notes, memory or chat logs. Do not type passwords; ask the user to log in.
- Personal data (names, document numbers, dates of birth) goes only into the booking site's own forms.
- Pay in the local currency of the merchant. Refuse dynamic currency conversion.
- Before paying, re-check the price and the conditions. Fares change between research and booking.

## Order of booking
1. **What is scarce or fixed first:** flights, trains, timed entries, the one hotel that accepts the dog.
2. **Then what is flexible:** hotels with free cancellation, tours, restaurants.
3. **Ask venues about the animal before paying for them**, by email, and keep the replies.

## Record every booking immediately
For each one, add to `data.js` (flights / train / hotels / notes) and to your bookings list:
- Booking code, PIN or order number, who it is in the name of, and the email it went to.
- Exact times, terminal or station, seats.
- Price paid, what is included (bags, breakfast, pet), and what is still to pay at the hotel.
- **Cancellation deadline and fee** (e.g. free until the 12th at 23:59, then one night charged).
- Animal: what the provider confirmed, and how (email, phone, chat), with the date.

## Alarms (the `alarms` list in data.js becomes phone reminders and the calendar file)
- Free cancellation deadlines (one day before).
- Online check-in opening (often 24 h before the flight; some airlines 48 h).
- "Buy the timed ticket" reminders for things you decided to buy on the day.
- Leave-for-the-airport and leave-for-the-station times.

## Check-in and documents
- Do the online check-in as soon as it opens: seats together, animal notices, dangerous-goods declaration (the user must agree to these).
- Download the boarding passes and train tickets as PDF, and send them to the travellers' phones
  (`bot/tg.sh` or any chat). **What you show at the gate or to the train conductor is the ticket with
  the QR code, not the purchase confirmation.** Purchase emails often say so literally
  ("this document is not a transport ticket").
- Note the boarding time, gate-closing time and seats in `data.js`.
