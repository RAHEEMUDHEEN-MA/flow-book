# Flow Book

An expense tracker for lazy people: open it, type `120 chai`, press Enter.

- One input. `+5000 salary` is income; `₹`, `rs`, `1,20,000` and `2k` are understood.
- Works with no account and no connection. Entries are stored on the phone.
- Tap an entry to edit or delete it. Tags are remembered by word.
- Books, with totals and search.
- With the server: Google sign-in, backup and sync across phones.

## Run it

```bash
npm install
npm run dev          # the app, http://localhost:5173
```

For sign-in and sync, copy `.env.example` to `.env`, fill in a Google Web OAuth client ID (with `http://localhost:5173` as an authorised origin), and in a second terminal:

```bash
npm run dev:server   # the API, proxied at /api
```

## Check it

```bash
npm run lint && npm test && npm run typecheck && npm run build
```

## Layout

| Path | What is there |
|---|---|
| `src/lib/` | Parser, money, days, word memory, the on-phone store and sync (no screens) |
| `src/app/`, `src/components/`, `src/screens/` | The interface |
| `server/` | The API, SQLite and the files server |
| `deploy/`, `Dockerfile` | Running it on a server |

Deploying: [DEPLOYMENT.md](DEPLOYMENT.md). Plan and decisions: [PLAN.md](PLAN.md).
