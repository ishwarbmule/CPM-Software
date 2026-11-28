# DE-CPM Deployment Guide (Vercel + Neon + Cloudinary)

DE-CPM runs entirely on managed cloud services. One Vercel deployment serves
every portal (main app, Admin Panel, Reports & Analysis, Vendor Partner App and
the five team role apps) because they are URL routes, not separate servers.

```
GitHub repo ──▶ Vercel (Next.js 16) ──▶ Neon Postgres (data)
                          └──────────▶ Cloudinary   (photos / PDFs / audio)
```

## 1. Prerequisites

| Service  | What you need | Where |
|----------|---------------|-------|
| GitHub   | This repository | https://github.com/ishwarbmule/CPM-Software |
| Vercel   | Free account linked to GitHub | https://vercel.com |
| Neon     | Project with a Postgres database | https://console.neon.tech |
| Cloudinary | Account with API keys | https://console.cloudinary.com |

## 2. Environment variables (Vercel Project Settings → Environment Variables)

| Variable | Value | Notes |
|----------|-------|-------|
| `DATABASE_URL` | Neon **pooled** connection string | `postgresql://...@ep-xxx-pooler...neon.tech/neondb?sslmode=require` — used by the app at runtime |
| `DIRECT_DATABASE_URL` | Neon **direct** connection string | Same host without `-pooler` — used by `prisma db push` / migrations |
| `AUTH_SECRET` | Long random string (32+ chars) | Signs the HMAC session cookies; changing it signs everyone out |
| `CLOUDINARY_CLOUD_NAME` | e.g. `ishwar007` | From Cloudinary Dashboard → Settings → Access Keys |
| `CLOUDINARY_API_KEY` | e.g. `151261912866669` | Same page |
| `CLOUDINARY_API_SECRET` | e.g. `dMDz...Ny_I` | Same page — never commit this |

Local development uses the same variables in `.env` (see `.env.example`).
No Cloudinary variables? `/api/uploads` automatically falls back to writing
files under `public/uploads/`, so the app still runs with zero configuration.

## 3. One-time database setup

```bash
# after cloning and wiring .env to your Neon project
bun install            # runs prisma generate (postinstall)
bun run db:push        # creates all 45+ tables in Neon (uses DIRECT_DATABASE_URL)
bun run db:seed        # optional: loads the full Indian construction demo data
```

## 4. Deploy to Vercel

1. Push the repo to GitHub.
2. Vercel Dashboard → **Add New… → Project** → import `CPM-Software`.
3. Framework preset is auto-detected (Next.js). Build command `next build`,
   output auto — no overrides needed.
4. Add the six environment variables from section 2 → **Deploy**.
5. Every push to `main` now auto-deploys.

### Post-deploy checklist

- Open `https://<your-app>.vercel.app/` → sign in `kunal / 1234` (demo CEO).
- Upload a site photo → it must appear under
  `https://res.cloudinary.com/<cloud>/image/upload/decpm/<firmId>/...`.
- Portals: `/?portal=admin`, `/?portal=analyst`, `/?portal=vendor`,
  `/?login=SITE_ENGINEER` (and the other team roles).

## 5. Cloudinary console settings

**Required once:** Cloudinary Dashboard → **Settings → Security** → enable
**"Allow delivery of PDF and ZIP files"**. Cloudinary blocks PDF/ZIP delivery
on new accounts by default; without this toggle, Document Vault files return
HTTP 401. Photos, audio and video need no change.

Organisation of uploaded media (automatic, enforced by `/api/uploads`):

| Uploader | Cloudinary folder |
|----------|-------------------|
| Team users (any role) | `decpm/<firmId>/` |
| Vendor partner app | `decpm/vendor-<vendorId>/` |
| Demo seed assets | `decpm/demo/` |

## 6. What moved where (SQLite → Neon migration summary)

| Before (single-machine) | After (cloud) |
|--------------------------|---------------|
| `db/custom.db` (SQLite file) | Neon Postgres (same 45+ Prisma models) |
| `public/uploads/<firmId>/…` on disk | Cloudinary object storage, CDN URLs stored in DB |
| File metadata (name, folder, version, size, mime) | unchanged — still rows in Neon |

The old `db/custom.db` remains in the repo as an offline archive/backup.
`prisma/schema.prisma` now targets `postgresql` via `DATABASE_URL` +
`directUrl`.

## 7. Operations cheat-sheet

```bash
bun run dev        # local dev server (auto-loads .env / .env.cloud)
bun run build      # production build (what Vercel runs)
bun run start      # run the production build locally
bun run db:push    # sync schema changes to Neon
bun run db:seed    # rebuild the demo dataset (idempotent, wipes first)
bun run lint       # eslint
```

## 8. Security notes

- `.env` / `.env.cloud` are gitignored — credentials never enter the repo.
- Rotate the Cloudinary API secret and Neon password if they were ever shared
  over chat or email (Neon → Roles & Users → reset password; Cloudinary →
  Settings → Access Keys → generate new secret).
- `AUTH_SECRET` must be unique per environment (local vs production).
