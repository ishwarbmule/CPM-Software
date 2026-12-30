# DE-CPM — Live Demo Edition

The salesroom copy of DE-CPM: prospects sign in and explore the full product
with rich, realistic showcase data. One of three editions sharing a single
codebase — see the root README, section **"Three editions, one codebase"**.

| | |
| --- | --- |
| Database | Neon Postgres — `DATABASE_URL` (default public schema, seeded showcase data) |
| Login URL | `/login` (landing at `/`) |
| Workspace | `/app` |

> **This database is a sales asset, not a deliverable.** It is never shipped to
> buyers — the sellable editions (one-time license, subscription cloud) run on
> their own clean Postgres schemas. Demo data can never leak into them: every
> request resolves to its own Postgres schema via the session token's edition
> claim.

## Sign-in credentials

| Username | Password | Signs in as |
| --- | --- | --- |
| `ishwar` | `1234` | CEO, Firm A — Domain Expansion (GST mode) |
| `ishwar2` | `0987` | CEO, Firm B — Domain Expansion 2 (Non-GST mode) |
| `CPM Analyst` | `1234` | CPM Analyst portal (read-only monetary console) |
| `sharma` | `1234` | Vendor Partner App (vendor portal demo) |

Every team also has its own focused portal (`/login/admin`, `/login/analyst`,
`/login/vendor`, `/login/site-engineer`, `/login/manager`, `/login/supervisor`,
`/login/operator`, `/login/finance`, `/login/auditor`). The remaining seeded
role accounts are listed on the login screen's **Demo accounts** panel.

## What to show first

1. **Project Hub** — the project gate. Walk through Skyline Tower (Rs 182 Cr),
   NH-48 (Rs 96 Cr) and Metro U-4 (Rs 58 Cr); after sign-in, every module
   operates strictly inside the selected project's scope.
2. **Approvals Queue** — the firm owner's pending decisions. One approval
   closes a material request and posts its money straight into Finance &
   Accounting.
3. **Material flow** — request with a chosen vendor, vendor dispatch with
   vehicle/material photos and invoice, site receipt by the engineer (field
   roles never see pricing), final approval by an admin.
4. **MIS exports** — MIS / Financial / Operational / Export centers, plus
   project PPT reports generated from each project's media library.

Strong second-round demos: the read-only analyst console (single project,
several projects or the whole firm), the Vendor Partner App on its own login,
dark mode, and the English / Hindi / Marathi switcher.

## Reset / reseed

Rebuild the demo showcase dataset from scratch (destroys all current data in
the demo schema):

```bash
bun run seed:demo
```

After a Prisma schema change, push the schema first, then seed:

```bash
bun run db:push     # applies the Prisma schema to Neon (DIRECT_DATABASE_URL)
bun run seed:demo
```
