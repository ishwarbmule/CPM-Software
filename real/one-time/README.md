# DE-CPM — One-Time License Edition

The perpetual, self-hostable edition: the buyer pays once, activates a license
key, and owns the install. Ships as this same repo with a clean, empty
database. One of three editions sharing a single codebase — see the root
README, section **"Three editions, one codebase"**.

| | |
| --- | --- |
| Database | Neon Postgres — `DATABASE_URL&schema=one_time` (clean — no seed data) |
| Login URL | `/real/one-time/login` |
| Activation wizard | `/real/one-time/activate` |
| Workspace | `/real/one-time/app` |

Suggested pricing — adjust freely; nothing in the code enforces price.
**Rs 49,999 perpetual**, 1 year of updates included.

## Folder layout

```
real/one-time/
  seed.ts           # reset the one_time Postgres schema to a clean, empty state
  new-license.ts    # issue a license key into the one_time schema
  README.md
```

| Command | What it does |
| --- | --- |
| `bun run seed:one-time` | wipes the `one_time` schema back to tables only — no firms, no users, no licenses |
| `bun run license:new "M/s Company Name" ["note"]` | creates an UNACTIVATED license and prints the key |

## End-to-end sale checklist

1. `bun install` — once, on the machine that issues keys (postinstall runs
   `prisma generate`).
2. `bun run seed:one-time` — make sure the database is clean (skip if it is).
3. `bun run license:new "M/s Patil Constructions" "note"` — prints a fresh key.
4. Send the buyer two things: the key and the app URL.
5. Buyer opens `<app-url>/real/one-time/activate`, enters the license key,
   company name and admin account (name, username, password of 8+ characters).
6. The app provisions the Firm + first CEO in one transaction and marks the
   key ACTIVATED.
7. Buyer signs in at `/real/one-time/login` with the admin account they chose.

## Key format

`DECPM-XXXX-XXXX-XXXX` — four alphanumeric blocks, generated from random bytes
and stored UNACTIVATED until used. Accepted pattern:
`^DECPM-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$`.

## Activation rules

- **One key = one activation.** A key with status ACTIVATED is refused with
  "This license has already been activated. Sign in instead."
- **REVOKED keys are refused** with a contact-support message.
- Unknown keys are refused; the wizard checks activation status up front via
  `GET /api/real/one-time/license`.

## Resetting the database

```bash
bun run seed:one-time
```

This destroys everything in the `one_time` schema — firms, users and licenses —
so run it only before a fresh sale or when the buyer asks to start over.

## Self-host deployment notes

- **Runtime**: Bun (preferred) or Node 20+. `bun install` runs
  `prisma generate` via postinstall.
- **Auth**: set `AUTH_SECRET` in `.env` to a strong random string — it signs
  the HMAC session tokens.
- **Database**: Neon Postgres via `DATABASE_URL` / `DIRECT_DATABASE_URL` in
  `.env`; this edition always uses the dedicated `one_time` schema for its own
  routes — no override needed. Run `bun run seed:one-time` once before going
  live.
- **Run**: `bun run dev` for evaluation; `bun run build && bun run start` for
  production.
- **Backup**: `pg_dump "$DATABASE_URL&schema=one_time"` (or use the Neon
  console) — the schema holds all company data. Take the dump while the server
  is idle for a consistent snapshot.
- **Isolation**: this edition uses its own session cookie name and token
  edition claim, so a one-time install never touches demo or cloud data.
