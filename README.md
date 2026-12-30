<div align="center">

# DE-CPM — Construction Project Management

**One system for the site, the ledger and the file.**

Daily site operations, material pipeline with vendor partners, client billing & vasuli,
finance & accounting, tax & compliance, banking & loans, AI assistant (Shiv),
PPT project reports — with a **separate login URL for every team**.

[![License: Non-Commercial](https://img.shields.io/badge/license-non--commercial-red.svg)](./LICENSE)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)](https://www.typescriptlang.org)
[![Prisma + Neon Postgres](https://img.shields.io/badge/Prisma-Neon%20Postgres-2D3748)](https://www.prisma.io)
[![Tailwind CSS 4](https://img.shields.io/badge/Tailwind-4-06B6D4)](https://tailwindcss.com)

</div>

---

## What is DE-CPM?

DE-CPM is a role-scoped construction project management prototype built around one
discipline: **one firm, one project, its own data — nothing ever mixes.** After signing
in, the whole screen becomes a project gate; every module then operates strictly inside
the selected project's scope. Site engineers never see a rupee of pricing; vendors see
only their own deliveries; analysts see only money, read-only.

The software ships as **two demo firms** — *Domain Expansion* (GST-registered) and
*Domain Expansion 2* (Non-GST, where no GST vocabulary ever appears) — with complete
data isolation between them.

<div align="center"><img src="docs/screenshots/login.png" alt="DE-CPM login with the portal directory" width="720" /></div>

---

## Every team signs in at its own URL

| Portal | URL | Who | Credentials (demo) |
| --- | --- | --- | --- |
| **Sign-in hub** | `/login` (landing at `/`) | Any team account + vendor tab | password chooses the firm |
| **Admin Panel** (separate console) | [`/login/admin`](/login/admin) | CEO (Admin) only | `ishwar / 1234` · `ishwar2 / 0987` |
| **Reports & Analysis** (separate portal) | [`/login/analyst`](/login/analyst) | CPM Analyst only | `CPM Analyst / 1234` · `CPM Analyst 2 / 0987` |
| **Vendor Partner App** | [`/login/vendor`](/login/vendor) | Vendors | `sharma / 1234` · `patil / 1234` · `balaji / 1234` |
| **Site Engineer login** | `/login/site-engineer` | Site Engineers only | `rahul / 1234` · `prakash / 0987` |
| **Project Manager login** | `/login/manager` | Managers only | `rajesh / 1234` |
| **Supervisor login** | `/login/supervisor` | Supervisors only | — |
| **Machine Operator login** | `/login/operator` | Operators only | `suresh / 1234` |
| **Finance login** | `/login/finance` | Finance / Accounts only | `neha / 1234` |
| **Auditor login** | `/login/auditor` | Auditors (read-only) | `mehta / 1234` |

Focused portals are **server-enforced**: credentials that belong to another team are
rejected with a "wrong portal" hint — and never count toward the lockout counter.

---

## The separate Admin Panel

The firm owner's control room lives at its own URL and is kept apart from day-to-day
operations: **team account management, vendor app access, firm details, project details
and password security.**

<div align="center"><img src="docs/screenshots/admin-panel.png" alt="Admin Panel overview" width="720" /></div>

- **Team Accounts** — create, edit, delete, activate/deactivate any account. Set the
  access level (role), reset passwords, and tick exactly which projects an operational
  member may enter.
  <div align="center"><img src="docs/screenshots/admin-team.png" alt="Team accounts management" width="720" /></div>
- **Vendor Access** — grant or revoke a vendor's Vendor App login, reset credentials.
- **Firm Details** — edit firm name, GSTIN / PAN, state, address (tax treatment is fixed
  at registration by design).
- **Project Details** — pick a project and correct anything: client, contacts, contract
  value, dates, category, status.
  <div align="center"><img src="docs/screenshots/admin-projects.png" alt="Project details editor" width="720" /></div>
  <div align="center"><img src="docs/screenshots/admin-vendors.png" alt="Vendor app access management" width="720" /></div>
- **Security** — self-service password change (also available to every member in
  Settings), scrypt-hashed passwords, signed 12-hour sessions, 5-attempt lockout,
  immutable audit trail.

---

## Reports & Analysis portal (monetary)

A dedicated, read-only monetary console for the analyst account. Pick **one project,
several projects, or the whole firm** — the console aggregates exactly that scope:
contract value, billed, received, outstanding receivables, vendor invoicing & payments,
PO commitments, net position, monthly income/expense trend and category mixes.

<div align="center"><img src="docs/screenshots/analyst-console.png" alt="Analyst console, all projects" width="720" /></div>
<div align="center"><img src="docs/screenshots/analyst-single-project.png" alt="Analyst console, single project" width="720" /></div>

---

## Dark mode, done properly

A warm, stone-charcoal dark theme (not a lazy gray inversion) across every portal —
login screens, admin panel, analyst charts, field apps. The choice is remembered.

<div align="center"><img src="docs/screenshots/dark-mode.png" alt="Dark mode" width="720" /></div>
<div align="center"><img src="docs/screenshots/role-login.png" alt="Site engineer login, dark" width="720" /></div>

---

## The material pipeline (vendor ↔ site ↔ finance)

1. **Request** — an admin or engineer raises a material request **selecting the vendor**.
2. **Vendor App** — the vendor gets the request on `/login/vendor` with a notification
   and accepts it.
3. **Dispatch** — the vendor declares vehicle details and uploads **vehicle photos,
   material photos and the invoice**; admins and site engineers are notified that the
   vehicle is on its way.
4. **Site receipt** — the site engineer photographs the unloading and confirms arrival —
   **no pricing is ever shown to field roles** (enforced server-side).
5. **Final approval** — an admin approves; the request closes and all monetary data is
   posted automatically into **Finance & Accounting** (ledger / vendor invoices).

<div align="center"><img src="docs/screenshots/engineer-app.png" alt="Site engineer field app" width="720" /></div>
<div align="center"><img src="docs/screenshots/vendor-login.png" alt="Vendor partner app login" width="720" /></div>

---

## Project PPT reports

Every project carries its own media library (logo, documents, site photos from engineers
and visitors) and generates **design-aligned PowerPoint reports from 5 templates** —
progress reports "till current date" with a timeline of what happened, plus completion
reports for finished projects. Generated decks are snapshotted in the report history and
re-downloadable.

---

## The 14 modules (per project, per firm)

| Group | Modules |
| --- | --- |
| Daily Site Operations | Daily Workbook · Broadcast Tasks · Material Requests · Gate Register · Labor Attendance · Machinery Logbook · Site Petty Cash |
| Projects | Site Progress · Milestones · Subcontractors · Project Team |
| Vendors & Procurement | Vendor Directory · Purchase Orders · GRN Matching · Vendor Invoices · Vendor Payments |
| Client Billing & Vasuli | Client Invoices · Receivables Aging · File Tracker · Client Receipts · Retention & EMD |
| Finance & Accounting | P&L · WIP Tracker · Advances & EMD · Bank & Cash · Scrap Income · Payroll · Daybook |
| Tax & Compliance | GST Filing · ITC Register · TDS Register · Tax Calendar *(hidden entirely for Non-GST firms)* |
| Banking & Loans | Bank Accounts · Loan Management · EMI Calendar |
| Reports & Analytics | MIS / Financial / Operational / Export centers · **Project PPT Reports** |
| Top-level | Dashboard · Approvals Queue · Alerts & Notifications · Document Vault · Team Management · Settings |

---

## Tech stack

- **Next.js 16 (App Router) + TypeScript 5** — one client app, REST API routes
- **Prisma ORM + Neon Postgres** — 45+ models, firm-scoped queries everywhere; all
  editions live in one Neon database, isolated by Postgres schema (see DEPLOY.md)
- **Cloudinary (optional)** — uploaded media (site photos, vendor proofs,
  documents, audio) goes to Cloudinary under firm-isolated folders when
  configured; local-disk fallback (`public/uploads/`) keeps zero-config local
  development working
- **Tailwind CSS 4 + shadcn/ui** (New York) + Lucide icons + sonner
- **Auth** — HMAC-signed httpOnly session cookies with a bearer-token fallback for
  embedded previews; separate signed cookie for vendor sessions; every token
  carries an edition claim ("ed") with per-edition cookies, so demo and
  saleable editions never share sessions
- **pptxgenjs** — server-side PPT generation
- **Recharts** — analyst visualizations
- **z-ai-web-dev-sdk** — Shiv, the AI assistant (briefings, commands, transcription)

## Three editions, one codebase

DE-CPM ships as one codebase with three saleable editions. Every edition lives
in its own Postgres schema on the Neon database, has its own login URL and its
own signed session cookies — demo data can never leak into a paid edition.

| Edition | Who it is for | Login URL | Database | Notes |
| --- | --- | --- | --- | --- |
| **Live Demo** | Prospects exploring the product with rich showcase data | `/login` | `DATABASE_URL` (public schema) | Seeded: Skyline Tower Rs 182 Cr, NH-48 Rs 96 Cr, Metro U-4 Rs 58 Cr. Not for sale. [README](./demo/README.md) |
| **One-Time License** | Firms that want a perpetual, self-hosted copy | `/real/one-time/login` | `DATABASE_URL&schema=one_time` | Clean schema; buyer activates a `DECPM-XXXX-XXXX-XXXX` key at `/real/one-time/activate`. [README](./real/one-time/README.md) |
| **Subscription Cloud (SaaS)** | Firms on a monthly plan, operated by DE-CPM | `/real/saas/login` | `DATABASE_URL&schema=saas` | Super admin provisions tenants at `/real/saas/super`; login is gated by subscription status. [README](./real/saas/README.md) |

## Getting started

Neon Postgres is the single database — set `DATABASE_URL` and
`DIRECT_DATABASE_URL` in `.env` (copy `.env.example`).

```bash
# 1. install
bun install        # runs prisma generate (postinstall)

# 2. push the schema and build the demo edition's showcase data
bun run db:push    # applies the Prisma schema to Neon (DIRECT_DATABASE_URL)
bun run seed:demo  # rebuilds the demo showcase dataset

# 3. run
bun run dev        # http://localhost:3000, sign in at /login
```

Each edition has its own Postgres schema and its own command:

```bash
bun run scripts/create-schemas.ts  # one-time: create the one_time + saas schemas
bun run seed:demo      # rebuild the demo showcase data (public schema)
bun run seed:one-time  # reset the one_time schema to a clean, empty state
bun run seed:saas      # reset the saas schema and create the Cloud super admin
bun run db:push        # apply the Prisma schema to Neon (DIRECT_DATABASE_URL)
```

`DATABASE_URL` is the **pooled** Neon connection string (app runtime,
serverless-friendly); `DIRECT_DATABASE_URL` is the direct connection used by
`prisma db push`. Edition schemas are appended automatically
(`&schema=one_time` / `&schema=saas`). Uploads fall back to `public/uploads/`
on disk when Cloudinary is not configured. Full Vercel deployment guide:
**[DEPLOY.md](./DEPLOY.md)**.

All demo credentials (every portal) work after `seed:demo` and are listed in
the login screen's **Demo accounts** panel.

## Architecture notes

- **Firm + project isolation** — every API query carries `firmId`, and project-scoped
  modules resolve the active `projectId` from the session's project gate. No cross-project
  or cross-firm data can leak into a view.
- **Financial blindness** — `SITE_ENGINEER`, `SUPERVISOR`, `MACHINE_OPERATOR` roles are
  stripped of all monetary fields at the server edge, not just hidden in the UI.
- **Audit trail** — logins, lockouts, account changes, firm/project edits, vendor access
  grants and approvals are all recorded immutably.
- **No middleware** — each route guards itself; the gate is a UI contract on top of the API.

## Repository map

```
src/
  app/page.tsx                  # the whole app shell: portals → gate → sections
  app/api/                      # REST API (auth, analyst, users, firms, projects, ...)
  components/app/
    login-view.tsx              # portal-aware login (main + focused role portals)
    admin-console.tsx           # separate Admin Panel (/login/admin)
    analyst-console.tsx         # Reports & Analysis portal (/?portal=analyst)
    admin/team-manager.tsx      # shared team CRUD (admin panel + Team Users section)
    admin/project-details-editor.tsx
    vendor-console.tsx          # Vendor Partner App
    engineer-view.tsx           # Site Engineer field app (pricing-blind)
    sections/                   # the 40+ admin sections (workbench layout)
prisma/schema.prisma            # all 45+ models
scripts/seed-vendors.ts         # demo vendor portal accounts
scripts/seed-analyst.ts         # CPM Analyst accounts
docs/screenshots/               # images used in this README
```

## License

Released under the **DE-CPM Non-Commercial License** — free to use, modify and share for
personal, educational and research purposes. **Commercial use requires the licensor's
prior written permission.** See [LICENSE](./LICENSE) for the full terms.

---

<div align="center">
<sub>Demo prototype with fictional data. Not certified for statutory accounting or tax filing.</sub>
</div>
