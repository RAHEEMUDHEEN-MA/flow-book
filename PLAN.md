# Flow Book upgrade plan

Started in a planning chat on 16 Dec 2026, then checked against the code and revised with the owner the same day. Check anything here against the code before relying on it.

## Goal

Make expense tracking frictionless for a lazy person, and open to anyone. When a choice trades features against speed of entry, speed wins.

**Target: open the app, type `120 chai`, press Enter. Under 3 seconds. A first-time visitor can do this before signing in.**

## Status of decisions

Decided by the owner:

- Remove the Firebase dependency.
- One repo, one service: a Node + TypeScript server that serves the built app and the API from one process, with SQLite as the database. This replaces the earlier choice of MongoDB.
- Keep Google sign-in. The app is public: anyone with a Google account can use it.
- Entries can be made before signing in. Signing in backs them up and syncs them.
- Follow the UI approach of `brugo_ams/brugo_ams_student`, because this is meant to be used as a mobile app.
- Low-friction expense entry is the primary aim.
- No Firebase data needs to be kept, so there is no migration. Firebase code and packages are removed in Phase 1.
- Deploy the way BruGo AMS does: GitHub Actions on push to `main`. Day-to-day work on `dev` or a feature branch.

Proposed, not yet confirmed: everything else below, including the phases, the API shape and the order of work.

Open questions, to ask the owner:

1. Android or iPhone? This decides how SMS capture works.
2. Mostly UPI or cash? If mostly UPI, move SMS capture into Phase 1.
3. Leave attachments out of Phase 1 and add them later? The new server has no file storage yet.
4. Reuse the Google OAuth client ID that Firebase created, or make a new one?

## Current state

- React 18, TypeScript, Vite, Tailwind, vite-plugin-pwa. Firebase Auth, Firestore and Storage. No test runner.
- All Firebase calls for data are in `src/firebase/`. Every page also imports `auth` and uses `react-firebase-hooks`, and components import types from `src/firebase/`.
- Routes: `/`, `/book/:id`, `/book/:id/add`, `/profile`, `/login`.
- A push to `main` deploys through GitHub Actions (`DEPLOYMENT.md`). The old `production`-branch scripts were removed; the branch is no longer used.

Known problems, checked against the code on 16 Dec 2026. The Firebase ones go away when Firebase is removed in Phase 1; they are kept here for the record:

- `getEntriesByBook` and `deleteEntriesByBook` filter only by `bookId`, but `firestore.rules` requires a matching `ownerUid`. Firestore rules are not filters, so with those rules deployed these queries should be rejected. If the live app works, the deployed rules are looser than the repo's: check them.
- `createEntry` awaits each tag write and then the entry write. With the persistent cache these only resolve once the server confirms them, so offline the form stays on "Saving...". The attachment upload also blocks the save.
- `AddEntryPage` waits for tags to load before showing the form.
- `BooksPage` loads every book's entries one after another before showing anything.
- `updateEntry` exists, but no page calls it, so entries can't be edited.
- No Storage rules are in the repo. Check who can read attachments.
- Amounts are floating-point numbers (`parseFloat`).
- The service worker uses `registerType: 'prompt'`, but nothing imports `virtual:pwa-register`, so nothing shows the prompt. A new version probably waits until every tab of the app is closed, so installed copies can stay on an old build.

## UI approach

Taken from `brugo_ams/brugo_ams_student`:

- Plain CSS with design tokens (`--brand`, `--surface`, `--text-2` and so on) in one stylesheet. Light and dark follow the phone, or a choice under More, applied in `index.html` before the first paint. Tailwind is dropped.
- Phone first: one column, at most 560 px wide, safe-area insets respected.
- A sticky blurred top bar and a bottom tab bar. Proposed tabs: Home (quick add and recent entries), Books, More.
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

### Before sign-in

- Everything works on the phone without an account. A new device starts with a local default book.
- Entries, books and word rules live in IndexedDB. Changes queue in an outbox, which goes to the server only once the user signs in.
- After a few entries, and under More, show "Sign in with Google to back up and sync". It never blocks anything and can be dismissed.
- On sign-in the queued changes upload under the new account. If the Google account already has data (a second phone), the local default book merges into the account's default book. Uploads use `clientId`, so retries can't duplicate.
- Signing out clears the phone's data. If there are unsynced changes, warn first.
- Ask for persistent storage (`navigator.storage.persist()`). Safari can clear a website's storage after 7 days of no use unless the site is added to the home screen, so the sign-in prompt should also suggest installing.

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

Small commits on `dev` or a feature branch. Steps 1–6 need no server.

Progress on 16 Dec 2026: steps 1, 2 and 4 are done. Step 5 is done except the bottom sheet (with step 6), the Books tab (with step 11), and asking for persistent storage and offering to install (with step 6, because entries are only on the phone until sign-in). Step 6 comes next, before step 3, so mistakes can be fixed. Nothing before step 8 needs Google keys; without `VITE_GOOGLE_CLIENT_ID` the app must work and simply not offer sign-in.

Assumed until the owner says otherwise: attachments are left out of Phase 1.

1. Add Vitest. Write the quick-add parser as a pure function, with tests.
2. Money helpers (paise to display and back), with tests.
3. Word memory as pure functions (suggest tags, learn a correction), with tests.
4. Local store in IndexedDB: entries, books, word rules, outbox. Client-generated IDs and soft deletes. Tests against a fake IndexedDB.
5. The new shell and quick-add screen in the brugo style: tokens and stylesheet, top bar, tab bar, sheet, quick-add input with Undo and chips. Works with no account.
6. The edit sheet: date, book, tags, note. Corrected tags update word memory.
7. Server scaffold: one process serving `dist/` and `/api`, SQLite, migrations, Vite proxy for development.
8. Google sign-in and sessions. Upload of the queued changes on first sign-in.
9. API for books, entries and word rules, scoped by session. API tests against an in-memory SQLite database, including proof that one user can't read or change another's data. Account deletion.
10. Sync engine and its triggers.
11. Books and More screens on the local store. Service worker: `autoUpdate`, `/api` excluded, update bar.
12. Remove Firebase: `src/firebase/`, `src/lib/firebase-error-handler.ts`, the `firebase` and `react-firebase-hooks` packages, `firestore.rules`, `firestore.indexes.json`, the Firebase variables in `.env.example`, and the Firebase steps in `SETUP.md` and `DEPLOYMENT.md`.
13. Dockerfile, the new deploy workflow, the VPS deploy script and the backup script. Check the "Done when" list. Once step 12 has removed the Firebase lint warnings, add `npm run lint` to the workflow.

### Done when

- A new visitor can add an entry with one line and Enter, without signing in.
- A repeat visit shows the input with no loading wait.
- An entry made in airplane mode appears at once and syncs exactly once after reconnecting.
- Entries made before sign-in appear in the account after signing in, exactly once.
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
