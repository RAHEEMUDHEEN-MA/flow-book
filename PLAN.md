# Flow Book upgrade plan

Started in a planning chat on 16 Dec 2026, then checked against the code and revised with the owner the same day. Check anything here against the code before relying on it.

## Goal

Make expense tracking frictionless for a lazy person, and open to anyone. When a choice trades features against speed of entry, speed wins.

**Target: open the app, type `120 chai`, press Enter. Under 3 seconds. A first-time visitor is one tap (Continue) away from this.**

## Status of decisions

Decided by the owner:

- Remove the Firebase dependency.
- One repo, one service: a Node + TypeScript server that serves the built app and the API from one process, with SQLite as the database. This replaces the earlier choice of MongoDB.
- Keep Google sign-in. The app is public: anyone with a Google account can use it.
- Everyone has an account. On first open the person taps Continue as a guest (a made-up name such as `swift-otter-42`, or their own), or signs in with Google, or enters a recovery code. Decided 17 Dec 2026, replacing "entries before signing in". Continue never waits for the server: the person is in at once, and the account is made as soon as the server answers.
- A guest's way back in is a recovery code, asked for later (a reminder on Home after 5 entries, always under More). The server keeps only its hash, so a code is shown once and asking again makes a new one. A guest can add Google later and keep the entries. A Google account that already has entries can't be added to a guest (409), by choice: no server-side merge yet.
- Follow the UI approach of `brugo_ams/brugo_ams_student`, because this is meant to be used as a mobile app.
- Low-friction expense entry is the primary aim.
- No Firebase data needs to be kept, so there is no migration. Firebase code and packages are removed in Phase 1.
- Deploy the way BruGo AMS does: GitHub Actions on push to `main`. Day-to-day work on `dev` or a feature branch.

Proposed, not yet confirmed: everything else below, including the phases, the API shape and the order of work.

Open questions, to ask the owner:

1. Android or iPhone? This decides how SMS capture works.
2. Mostly UPI or cash? If mostly UPI, move SMS capture into Phase 1.
3. Leave attachments out of Phase 1 and add them later? The new server has no file storage yet.
4. Create a new Google Web OAuth client (not Firebase's, which goes when that project is shut down). Steps in `deploy/README.md`.

## Current state

Checked against the code on 17 Dec 2026 (`main`, `dev` and `origin/main` are all at d24e605; `npm test` passes, 187 tests in 13 files).

- Live at flowbook.brugobyte.com: still the static build only. The `deploy-vps.yml` workflow runs lint, tests and build on every push to `main`, then rsyncs `dist/`. The server is on `main` but not deployed.
- Built and merged: quick add with a keypad, usual words and starter words (chips can be pinned, given an amount or removed by holding), word memory, editing in a bottom sheet that closes by swiping down, books, the Fastify + SQLite server, sign-in and sync, install card, persistent-storage request (on Home), Docker packaging, and the privacy page (`public/privacy.html`).
- Added since the plan: the redesign (design tokens, components, motion, logo B), and "Check for updates" under More, with a dot, a line on Home, a quiet check, and the version and release time.
- React 18, TypeScript, Vite, vite-plugin-pwa, plain CSS. Entries in IndexedDB. Tests with Vitest (`npm test`). Firebase, Tailwind and the router are gone.
- Sign-out warns about unsynced changes and "Delete account" is under More. The login endpoint is rate-limited; logout, sync and account deletion are not.
- API tests cover isolation between users and account deletion (`server/app.test.ts`).
- `origin/production` is an old Firebase-era branch, no longer used by any workflow. Delete it when the owner agrees.

Not done:

- Google sign-in has never run against Google: no client ID is set (`VITE_GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_ID`), so the sign-in card stays hidden. The redirect mode for the iPhone home-screen app (with the `g_csrf_token` check) is not built.
- Attachments.
- Pull to refresh and skeleton placeholders. The `version.json` update bar was replaced by the service-worker update and the "Check for updates" row.
- The Docker deploy is not wired to `main`: `publish-server.yml` is manual-only, and no workflow runs `deploy/deploy-flow-book`.
- Off-server backups and a restore test (scripts exist in `deploy/`; the owner sets them up).
- Phase 3 has not been started.

## UI approach

Taken from `brugo_ams/brugo_ams_student`:

- Plain CSS with design tokens (`--brand`, `--surface`, `--text-2` and so on) in one stylesheet. Light and dark follow the phone, or a choice under More, applied in `index.html` before the first paint. Tailwind is dropped.
- Phone first: one column, at most 560 px wide, safe-area insets respected.
- Home is keypad first: the amount is the hero, a boxless keypad sits under it, and a Save button says what it saves. Entries wait in a pull-up panel (peek, half, full; moved only by its handle). A book pill at the top changes the book; the avatar opens More. Other screens keep a top bar. A floating blurred tab bar: Home, Books, More.
- Layered greys: a soft grey page with white surfaces (true black page in dark mode), and a visible edge on both layers. Entries carry a category icon, worked out from the tags or the word (`src/lib/category.ts`).
- Bottom sheets for details and editing. The phone's Back button closes them.
- Hash routes, so Back and reload keep the place.
- Pull to refresh, skeleton placeholders, inline SVG icons, no UI library.
- The update bar driven by `/version.json`.

One difference: the student app has no service worker. Flow Book needs one so that it opens offline. Keep vite-plugin-pwa with `registerType: 'autoUpdate'`, show the update bar on top, and exclude `/api` from the navigation fallback.

## Phase 1: Quick add, off Firebase

### Quick add

- The app opens on a single input. No book selection, and no sign-in, first.
- `120 chai` is a Rs 120 expense, now, in the default book. `+5000 salary` is income.
- Word memory: once "chai" is tagged food, later entries get that tag automatically. Correcting a tag updates the memory.
- One-tap chips for frequent expenses.
- Save immediately and show Undo. No confirmation dialog.
- Date, book, tags and note are optional details, editable afterwards in a bottom sheet.
- Never block the input on a network request.

Keep the parser a pure function with unit tests. Cover `120 chai`, `chai 120`, `+5000 salary`, `1,200 rent`, `99.50 milk`, a missing amount, and text containing a second number such as `120 chai 2 cups`. Proposed rule: a number at the start is the amount, else a number at the end. Other numbers stay in the description, so `120 chai 2 cups` is Rs 120, "chai 2 cups". Reject more than two decimal places.

Also understood, as decided by the owner:

- A rupee sign or `rs` before or after the number: `₹120 chai`, `rs 120 chai`, `120rs chai`.
- Indian commas as well as international ones: `1,20,000 car`, `1,200 rent`.
- `k` for thousand: `2k rent` is Rs 2,000, `1.5k` is Rs 1,500.
- A minus sign for an expense: `-120 chai`, the same as no sign. `+` means income.

### Before the server answers

Replaced by guest accounts (see "Status of decisions"). What stays true: the phone never waits for the server.

- Everything works on the phone while the account is not yet made on the server, or the server can't be reached. A new device starts with a local default book.
- Entries, books and word rules live in IndexedDB. Changes queue in an outbox, which goes to the server only once the user signs in.
- Under More, a guest sees "Add Google" and a recovery-code card.
- On sign-in the queued changes upload under the new account. If the Google account already has data (a second phone), the local default book merges into the account's default book. Uploads use `clientId`, so retries can't duplicate.
- Signing out clears the phone's data. If there are unsynced changes, warn first.
- Ask for persistent storage (`navigator.storage.persist()`). Safari can clear a website's storage after 7 days of no use unless the site is added to the home screen, so the sign-in prompt should also suggest installing.

### Guest accounts

Built on `feature/guest-accounts`, 17 Dec 2026: `POST /api/auth/guest`, `/api/auth/recover`, `/api/auth/recovery-code` and `/api/auth/link-google`, a welcome screen, a recovery card under More and a reminder on Home. Guests are `users` rows with `is_guest = 1`, a made-up `guest:` sub and no email. Recovery codes are 80 random bits (16 Crockford base32 characters), stored as a hash, with tight rate limits.

- Signing out as a guest asks first, because only the code brings the entries back.
- Not done: a Google account that already has entries can't be merged with a guest. The guest keeps its own account and can use the recovery code.

### Sign-in

- The browser gets an ID token from Google Identity Services (button or One Tap). The server verifies it with `google-auth-library`, including the audience, and identifies users by Google `sub`, not email.
- The server then sets its own HttpOnly, Secure, SameSite session cookie, kept in a `sessions` table. Sessions last a long time and renew on use (for example a year), so a user signs in once.
- Add Google's redirect mode as a fallback for the iPhone home-screen app, where popups are unreliable. Redirect mode posts to the server, which must check Google's `g_csrf_token` cookie against the posted value.
- Public app: set the Google consent screen to External and publish it ("In production"). Basic scopes (openid, email, profile) need no Google review. A homepage and privacy policy link are required.
- Rate-limit the auth endpoints.
- Users can delete their account and all their data.

### Server

- Node + TypeScript in the same repo and the same `package.json`. One process serves `dist/` and `/api` on one port, behind the VPS's existing reverse proxy, which handles the domain and certificate.
- SQLite with `better-sqlite3`, in WAL mode. The database file lives outside the app folder, for example `/var/lib/flow-book/flow-book.db`, and is never committed.
- Schema changes are plain SQL migration files, applied at start-up.
- Every query is scoped by the user ID from the session, never one sent by the client.
- Store money as integer paise.
- Store times in UTC as integer milliseconds. Compute days and months in Asia/Kolkata (with `Intl` or `date-fns-tz`; date-fns v2 has no time zones).

Suggested tables:

| Table | Main columns |
|---|---|
| users | id, google_sub (unique), email, name, default_book_id, created_at |
| sessions | token_hash, user_id, created_at, expires_at, last_seen_at |
| books | id, user_id, client_id, name, updated_at, deleted_at, seq |
| entries | id, user_id, book_id, client_id, type, amount_paise, occurred_at, description, tags (JSON), source, status, updated_at, deleted_at, seq |
| word_rules | user_id, word, tags (JSON), uses, updated_at, seq |

Constraints and indexes: unique `entries (user_id, client_id)`, unique `books (user_id, client_id)`, `entries (user_id, book_id, occurred_at desc)`, primary key `word_rules (user_id, word)`. Saves are `INSERT … ON CONFLICT … DO UPDATE`. `seq` comes from one increasing counter, so a device can pull "everything changed since seq N".

### Offline sync

- Write to IndexedDB first and update the screen at once. Sync afterwards.
- Generate `clientId` on the device. The server upserts on it, so retries can't create duplicates.
- Push the outbox, then pull changes since the last `seq`. When both sides changed a row, the newer `updated_at` wins.
- Sync when the app opens, when it returns to the foreground and when the connection returns. Don't rely on the Background Sync API, which iOS Safari lacks.
- Soft-delete entries so that deletes and Undo sync too.

### Deployment

Same strategy as BruGo AMS, decided by the owner. `main` is production: every push to it deploys through GitHub Actions, with no approval step. See `DEPLOYMENT.md`.

- Now (static app): build, then rsync `dist/` to the VPS.
- With the server (step 13): build a Docker image, push it to GitHub Container Registry tagged by commit, then SSH to the VPS and run a deploy script kept in `deploy/`. Keep the SQLite file in a host folder mounted into the container, so a deploy can't wipe it. Set a memory limit, cap container logs and remove old images.
- Backups: a nightly `VACUUM INTO` copy of the database, sent off the VPS. Test a restore.

### Proposed order of work

1. Parser. 2. Money helpers. 3. Word memory. 4. On-phone store. 5. Quick-add screen. 6. Edit sheet, install card, persistent storage. 7. Server and SQLite. 8. Google sign-in. 9. Sync API and isolation tests. 10. Sync engine. 11. Books and More screens, service worker. 12. Firebase removed. 13. Docker, deploy and backup scripts.

Done by 17 Dec 2026, checked in the code: steps 1 to 12, and the files of step 13. In the code, migrations are SQL strings in `server/db.ts`, the sync and account API is `/api/auth/*`, `/api/sync` and `/api/account` (one sync endpoint instead of one per kind of record), and keys are `(user_id, client_id)` with a change counter per user.

Left, for the owner (`deploy/README.md`): create the Google client ID, publish the consent screen, prepare the server, point nginx at it, set up off-server backups and test a restore. Then switch deploys to the Docker workflow.

### Done when

- A new visitor can add an entry after one tap (Continue), with no password.
- A repeat visit shows the input with no loading wait.
- An entry made in airplane mode appears at once and syncs exactly once after reconnecting.
- Entries made before the account exists on the server appear in it, exactly once.
- A guest can get back in on a new phone with the recovery code, and can add Google without losing entries.
- One user can't read or change another user's data, proven by API tests.
- An entry can be edited.

## Phase 2: Switch off Firebase

No data is kept, so there is no import. Once the new app is deployed and working, the owner shuts down the Firebase project. That is the owner's action: don't delete the project or its data from here.

## Phase 3: Barely type at all

- Bank or UPI SMS becomes a draft entry, confirmed with one tap. Drafts don't count in totals until confirmed.
- Android: an automation app such as MacroDroid posts the message to the API. iPhone: a Shortcuts message automation does the same.
- This endpoint needs its own revocable token, stored hashed, because the phone automation has no session cookie.
- Ignore OTPs, promotions and failed payments. Avoid duplicates using the UPI reference when there is one.
- Build the SMS parser from real, redacted samples from the owner's bank.
- One nightly nudge: "3 to confirm, anything in cash?"
- Automatic repeats for rent, subscriptions and EMIs.

## Not now

AI categorisation, receipt scanning, budgets, charts.

## Working rules

- This repo is **public**. Never commit `.env` files, the SQLite database or its backups, Firebase service account keys, database exports or real SMS samples.
- The VPS runs other apps. Give Flow Book its own process, system user, database file and certificate, and don't change the others.
- Don't delete Firebase data, push or deploy without asking the owner.
- Work in small, reviewable commits on a branch.
