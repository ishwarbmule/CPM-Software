# DE-CPM Cloud — Subscription Edition (SaaS)

The operated edition: firms subscribe, DE-CPM runs the server. Tenants are
provisioned by a super admin and every tenant login is gated by subscription
status. One of three editions sharing a single codebase — see the root README,
section **"Three editions, one codebase"**.

| | |
| --- | --- |
| Database | Neon Postgres — `DATABASE_URL&schema=saas` (clean — tenants only) |
| Tenant login URL | `/real/saas/login` |
| Super admin panel | `/real/saas/super` |
| Workspace | `/real/saas/app` |

Suggested pricing — adjust freely; nothing in the code enforces price.

| Plan | Price | Plan code |
| --- | --- | --- |
| Basic | Rs 2,999 / month | `BASIC` |
| Pro | Rs 5,999 / month | `PRO` |
| Enterprise | Rs 11,999 / month | `ENTERPRISE` |

## Super admin

Set up once:

```bash
bun run seed:saas   # resets the saas schema and creates only the super admin
```

- Default credentials: `superadmin / DeCPM-Super-2026`
- **Change this password immediately after first sign-in.**
- Override at seed time with `SAAS_SUPER_USERNAME` / `SAAS_SUPER_PASSWORD`.

The super admin is an operator account inside the `saas` Postgres schema; it is
not a firm user and cannot access firm data routes.

## Tenant lifecycle

Provisioning creates Firm + CEO + Subscription in one transaction — either a
TRIAL (default 14 days, up to 90) or ACTIVE for N months (up to 36):

create → trial → active → renew → (suspend / resume / expire / revoke)

All transitions run from the super admin panel (or the PATCH endpoint below):

| Action | Payload | Effect |
| --- | --- | --- |
| activate | `months?` (default 12) | status ACTIVE; expiry extends from the later of now and the current expiry |
| extend | `months` | pushes `expiresAt` out, keeps status |
| set-plan | `plan` | BASIC / PRO / ENTERPRISE |
| suspend | — | SUSPENDED; login blocked, data kept |
| resume | — | ACTIVE if expiry is still in the future, else EXPIRED |
| expire | — | EXPIRED immediately |
| revoke | — | REVOKED; terminal, login refused |
| reset-password | `password` | new password for the tenant's CEO, clears any lockout |

## Login gating rules

Only these tenants can sign in at `/real/saas/login`:

- status **TRIAL** with a future `expiresAt`
- status **ACTIVE** with a future `expiresAt`

Everything else is refused with a clear billing message before the password is
even checked — so blocked tenants never increment a lockout counter:

| Status | Buyer sees |
| --- | --- |
| EXPIRED (or date passed) | subscription has expired — renew with your account manager |
| SUSPENDED | suspended — contact DE-CPM support to restore access |
| REVOKED | revoked — contact DE-CPM support |
| No subscription row | no subscription linked yet — contact DE-CPM support |

Mid-session expiry is enforced too: every `/api/auth/me` poll re-checks the
subscription, so an expired tenant loses access without waiting to sign in.

## API surface

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/real/saas/auth/login` | tenant sign-in (subscription-gated) |
| POST | `/api/real/saas/super/session` | super admin sign-in |
| GET | `/api/real/saas/super/session` | super admin session check |
| DELETE | `/api/real/saas/super/session` | super admin sign-out |
| GET | `/api/real/saas/super/tenants` | list tenants with subscription, admin and usage counters |
| POST | `/api/real/saas/super/tenants` | provision Firm + CEO + Subscription |
| PATCH | `/api/real/saas/super/tenants/[id]` | tenant lifecycle actions (table above) |

## Daily operation runbook

- **New sale** — super panel → create tenant → plan + ACTIVE + 12 months →
  send the CEO their username and password.
- **Trial first** — create with TRIAL (14 days); convert by Activate when they
  pay.
- **Renewal** — Activate (re-extends from the later of now and the current
  expiry) or Extend for a top-up.
- **Plan change** — set-plan.
- **Non-payer** — Suspend. Restore with Resume once they pay; it flips back to
  ACTIVE only if the expiry is still in the future.
- **Forgotten CEO password** — reset-password.

## Backup

The whole tenant database is one Postgres schema: dump it with
`pg_dump "$DATABASE_URL&schema=saas"` (or use the Neon console). Take the dump
while the server is idle for a consistent snapshot.
