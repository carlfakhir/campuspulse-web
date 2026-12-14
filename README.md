# CampusPulse learning prototype (Sprint 5)

HxAzzam, CS 4261/8803 Mobile Apps and Services, Fall 2026.

A "near me, soon" map of things happening on Georgia Tech's campus. Official events come from the public Engage feed. Students, staff and officers can post informal things (leftover food, a pickup game) that expire after an hour unless someone confirms them.

- App: https://campuspulse.cfakhir3.workers.dev
- Live test data: https://campuspulse.cfakhir3.workers.dev/stats
- Raw data as CSV: `/api/export/logs.csv`, `checks.csv`, `posts.csv`, `events.csv`, `ingest_runs.csv`

## What it tests

1. Does a daily noon reminder bring people back more often than no reminder? Group B (`B01` to `B04`) gets reminders and group A (`A01` to `A04`) does not.
2. Do people use the saved events list to plan ahead and come back to what they saved?
3. How often is the first screen empty when someone opens the app?
4. Do people go after tapping "Walk there", now that the follow-up question waits up to 24 hours?

The questions from earlier sprints (is the map full during the day, do people tap "Walk there", will anyone post, do checks keep pins accurate, do people come back) are still answered from the same logs.

## How it works

- Two Cloudflare Workers share one D1 database. The main Worker serves the web app, the API and the stats page. The reminder Worker is described under Reminders.
- A cron trigger runs every 15 minutes. It pulls the next 8 days of approved public events from Engage, drops online and multi-day listings, and places events on the map. Events without a pin are placed with a building table (`src/buildings.js`) that was built from the medians of Engage events that did have pins.
- Data lives in Cloudflare D1 (SQLite). Tables: `events`, `checks`, `logs`, `ingest_runs`, `push_subscriptions` (see `migrations/`).
- Informal posts expire after 60 minutes. A "still going" answer pushes the end out 30 minutes. Two "it's over" answers take the pin down.
- After someone taps "Walk there", the next time they open the app (5 minutes to 24 hours later) it asks "Did you make it?" The question appears in the app itself, so it works without notifications.
- Every open, view, filter, save, directions tap, post and check is logged with an anonymous device ID, along with what the first screen showed after each open, saved list opens, participant code entry, reminders turned on or off, reminder sends and reminder taps. Test sessions add `?t=P01` (participant code) to the URL so a session can be matched to its participant. The code `TEST` marks the team's own debugging and is left out of the stats.

## Reminders (Sprint 5)

- The app is installable from the home screen (`/manifest.json`, `/sw.js`). In the installed app a bell in the header turns reminders on (asks for notification permission and saves the push subscription in the `push_subscriptions` table, never exported) and off (removes it). A crossed-out bell means off.
- A second Worker in `notifier/` runs at 12:00 PM Atlanta time every day. It sends one web push reminder to each subscribed phone whose participant code (taken from that phone's rows in the activity log) is in the reminder group (`B01` to `B04`, plus any code starting with `TEST`), starting the day after it subscribed, and logs each accepted send as a `notify` row in the shared activity log. Tapping the reminder logs a `tap` row with the same id.
- Study participants enter their code by tapping the CampusPulse title three times, because a home-screen install does not keep the code from the link. The taps do nothing once the phone has a code.

## Run it

```
npm install
npx wrangler d1 migrations apply campuspulse-db --local
npx wrangler dev --test-scheduled   # then curl localhost:8787/__scheduled to ingest
npx wrangler d1 migrations apply campuspulse-db --remote
npx wrangler deploy

cd notifier
npm install
npx wrangler secret put VAPID_PRIVATE_KEY
npx wrangler deploy
```

## Why a web app instead of the iOS build

Sprint 2 planned a TestFlight build. Cohort feedback pointed out that iOS only would leave out Android testers, and that Render's free tier sleeps after inactivity. A web app runs on both platforms from one link, so recruiting is a QR code instead of TestFlight invites. Jad's SwiftUI prototype (github.com/jmbgat/campusFinder) stays the reference for the native version.
