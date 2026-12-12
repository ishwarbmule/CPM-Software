# DE-CPM Deployment Guide (Vercel + Neon + Cloudinary)

This app is fully cloud-ready. Local dev and production share the same stack:

- **Database**: Neon Postgres (serverless Postgres)
- **Media**: Cloudinary (photos, PDFs, audio, video — direct browser-signed upload)
- **Hosting**: Vercel (Next.js 16 App Router)

---

## 1. Environment variables

`.env` is gitignored — never commit it. Create it locally with these REAL values
(already configured in this workspace):

```env
DATABASE_URL="postgresql://neondb_owner:npg_Lr37RPQhAVCz@ep-tiny-smoke-bdx7cp1b-pooler.c-8.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
DIRECT_DATABASE_URL="postgresql://neondb_owner:npg_Lr37RPQhAVCz@ep-tiny-smoke-bdx7cp1b.c-8.us-east-2.aws.neon.tech/neondb?sslmode=require"
CLOUDINARY_CLOUD_NAME="ishwar007"
CLOUDINARY_API_KEY="151261912866669"
CLOUDINARY_API_SECRET="dMDzWPaai8BxnWCUD9KJP8VNy_I"
AUTH_SECRET="decpm-9f4b2c7a1e8d5f3a6b0c4e2d8f1a3b5c7d9e0f2a4b6c8d0e2f4a6b8c0d2e4f6a"
```

### What each variable does

| Variable | Used by | Notes |
|---|---|---|
| `DATABASE_URL` | Prisma client at runtime | **Pooled** URL (contains `-pooler`). Required for serverless/Vercel. |
| `DIRECT_DATABASE_URL` | `prisma db push` / migrations (`directUrl` in schema.prisma) | **Non-pooled** URL (no `-pooler` in host). |
| `CLOUDINARY_CLOUD_NAME` | `src/lib/cloudinary.ts` + upload API | Your Cloudinary account: `ishwar007`. |
| `CLOUDINARY_API_KEY` | upload signing (HMAC-SHA1) | `151261912866669`. |
| `CLOUDINARY_API_SECRET` | upload signing (server only) | Keep secret. |
| `AUTH_SECRET` | `src/lib/session.ts` (HMAC token signing) | Any long random string. Rotate for production. |

Code references verified: only these 5 variables are read
(`process.env.DATABASE_URL`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`,
`CLOUDINARY_API_SECRET`, `AUTH_SECRET`) plus `DIRECT_DATABASE_URL` via
`prisma/schema.prisma`.

---

## 2. Deploy to Vercel — step by step

### Step 1 — Push the repo (done)
Repo: https://github.com/ishwarbmule/CPM-Software.git (branch `main`).

### Step 2 — Import into Vercel
1. Go to https://vercel.com/new
2. Click **Import Git Repository** → choose `ishwarbmule/CPM-Software`
3. Framework preset is auto-detected: **Next.js** (build command `next build`,
   output auto). Do not change anything here.

### Step 3 — Add environment variables
In the import screen open **Environment Variables** and add all 6 keys from the
block above (or add them later in Project → Settings → Environment Variables).
Add them to **Production, Preview and Development** scopes.

### Step 4 — Deploy
Click **Deploy**. First build takes ~2–3 minutes.

### Step 5 — Point Prisma at Neon (first time only)
The Neon database in this project is already schema-pushed and seeded, so no
extra step is needed. If you ever need to update the schema from your machine:

```bash
bunx prisma db push          # uses DIRECT_DATABASE_URL automatically
bun run db:seed              # re-seeds demo data (src/scripts/seed.ts)
```

### Step 6 — Custom domain (optional)
Project → Settings → Domains → add your domain; follow the DNS instructions.

---

## 3. Post-deploy checklist

1. Open the deployment URL - the production landing page renders (features,
   screenshots, pricing, FAQ and legal pages under /legal/...).
2. Sign-in hub at `/login`, every team also has its own URL: `/login/admin`,
   `/login/analyst`, `/login/vendor`, `/login/site-engineer`, `/login/manager`,
   `/login/supervisor`, `/login/operator`, `/login/finance`, `/login/auditor`.
   The workspace after sign-in lives at `/app`.
3. Demo accounts:
   - Team (Firm A "Domain Expansion", GST): `ishwar / 1234` (CEO)
   - Team (Firm B "Domain Expansion 2", NON-GST): `ishwar2 / 0987` (CEO)
   - Vendor: `sharma / 1234` (Shree TMT Steel Traders) or `patil2 / 1234`
4. Verify the trilingual switcher (EN / मराठी / हिंदी) in the top bar.
5. Check the GST-to-non-GST one-way project mirror: Firm B's project hub shows
   Skyline Tower and other Firm A projects badged "Mirrored" (read-only, no
   monetary or GST data).
6. Upload a photo from Engineer → Daily Progress to confirm Cloudinary works
   from the deployed domain.

---

## 4. Local development

```bash
bun install
bun run dev            # http://localhost:3000 (Postgres via .env)
bun run lint
bun run db:seed        # reset + reseed demo data
```

---

## 5. Security notes

- `.env` is in `.gitignore` — confirmed safe (never pushed).
- The GitHub PAT used to push should be **revoked/rotated** after this push
  (GitHub → Settings → Developer settings → Tokens).
- For production, rotate `AUTH_SECRET` and the Cloudinary/Neon credentials
  since they were shared in chat.

---

## 6. Editions

One codebase, three saleable editions. Each edition resolves to its own SQLite
file in `db/` — never point two editions at the same database:

| Edition | Database | Login URL |
|---|---|---|
| Live Demo | `db/demo.db` — seeded showcase data (Skyline Tower Rs 182 Cr, NH-48 Rs 96 Cr, Metro U-4 Rs 58 Cr) | `/login` |
| One-Time License | `db/one-time.db` — clean; buyer activates a `DECPM-XXXX-XXXX-XXXX` key | `/real/one-time/login` |
| Subscription Cloud | `db/saas.db` — clean; tenants provisioned by the super admin | `/real/saas/login` |

Deploying to a server needs, once:

- `AUTH_SECRET` set to a strong random string — it signs every session token.
- The three seeds run once: `bun run seed:demo`, `bun run seed:one-time`,
  `bun run seed:saas`.

The cloud edition's super admin defaults to `superadmin / DeCPM-Super-2026` —
change it immediately after first sign-in. Edition details:
[demo/README.md](./demo/README.md) ·
[real/one-time/README.md](./real/one-time/README.md) ·
[real/saas/README.md](./real/saas/README.md).
