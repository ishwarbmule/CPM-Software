# DE-CPM — Vercel Deployment Guide (Neon Postgres + Cloudinary)

This app is fully cloud-ready: **Neon Postgres** for data, **Cloudinary** for all
media (site photos, vendor dispatch photos, unload photos, documents, audio, video),
and stateless signed-cookie sessions — nothing is stored on the server disk, so it
runs on Vercel serverless without changes.

---

## 1. Environment variables (Vercel → Project → Settings → Environment Variables)

Add these five (values below are the live project credentials):

| Name | Value |
|---|---|
| `DATABASE_URL` | `postgresql://<user>:<password>@ep-xxxx-pooler.<region>.aws.neon.tech/neondb?sslmode=require` |
| `DIRECT_DATABASE_URL` | `postgresql://<user>:<password>@ep-xxxx.<region>.aws.neon.tech/neondb?sslmode=require` |
| `CLOUDINARY_CLOUD_NAME` | `<your-cloud-name>` |
| `CLOUDINARY_API_KEY` | `<your-api-key>` |
| `CLOUDINARY_API_SECRET` | `<your-api-secret>` |
| `AUTH_SECRET` | `<long random string - openssl rand -hex 32>` |

Notes:
- Use the **pooled** (`-pooler`) host for `DATABASE_URL` — it is required for serverless.
- Use the **direct** (non-pooled) host only for `DIRECT_DATABASE_URL` (schema push).
- `AUTH_SECRET`: in production, generate your own long random string
  (e.g. `openssl rand -hex 32`). Rotating it signs everyone out once — harmless.

## 2. Build settings (auto-detected)

- Framework: **Next.js** (App Router)
- Build command: `next build` (default)
- Output: default (do NOT use "standalone")
- Install command: default — `postinstall` already runs `prisma generate`

## 3. One-time database setup

The Neon database is already schema-pushed and seeded. If you ever need to redo it:

```bash
# from the repo root with the two DATABASE_URL vars in .env
bunx prisma db push          # creates/updates all tables (uses DIRECT_DATABASE_URL)
bun run db:seed              # wipes + loads the full demo dataset
```

## 4. Deploy steps (click-through)

1. Push this repo to GitHub (done — `main` branch).
2. Go to https://vercel.com/new
3. **Import** the repository `ishwarbmule/CPM-Software`.
4. Vercel detects Next.js — accept defaults.
5. Open **Environment Variables** and add the six entries from the table above.
   (Add them for Production, Preview and Development.)
6. Click **Deploy**. First build takes ~2-3 minutes.
7. Open the produced URL — the main login loads from Neon; every photo loads from Cloudinary.

## 5. Cloudinary requirement (PDF/ZIP delivery)

Documents (PDFs) are uploaded to Cloudinary as `raw` resources. If PDF previews or
downloads 404 on the deployed app, enable it once:

> Cloudinary Console → Settings → Security → **"Allow delivery of PDF and ZIP files"** → Save

Demo document URLs use `res.cloudinary.com/.../raw/upload/decpm/demo/...`.

## 6. Demo credentials (after seeding)

| Portal | URL | Username | Password |
|---|---|---|---|
| Main login (CEO GST firm) | `/` | `ishwar` | `1234` |
| Manager | `/` | `rajesh` | `1234` |
| Site Engineer app | `/?login=site-engineer` | `rahul` | `1234` |
| Machine Operator app | `/?login=machine-operator` | `suresh` | `1234` |
| Finance | `/` | `neha` | `1234` |
| Auditor | `/` | `mehta` | `1234` |
| Non-GST firm CEO | `/` | `ishwar2` | `0987` |
| Non-GST site engineer | `/` | `prakash` | `0987` |
| Analyst portal | `/?portal=analyst` | `CPM Analyst` | `1234` |
| Admin panel | `/?portal=admin` | `ishwar` | `1234` |
| Vendor app (GST) | `/?portal=vendor` | `sharma` | `1234` |
| Vendor app (Non-GST) | `/?portal=vendor` | `patil2` | `0987` |

## 7. Demo data story (what to show clients)

The seed creates a complete, visible pipeline in "Skyline Tower" (DE-GST-001):

1. **Pending approval** — TMT 12mm request sits in the CEO Approvals Queue.
2. **Sent to vendor** — Cement 600 bags routed to Bhor Cement Agency;
   TMT 8mm routed to Shree TMT (visible in the vendor app).
3. **Vendor accepted** — M-Sand & TMT 25mm accepted, ready to start the journey.
4. **In transit with photos** — TMT 16mm dispatched by Shree TMT:
   driver Salim Shaikh, vehicle MH-12 AB 4455, truck + material + invoice photos.
5. **Received at site** — Red Bricks 50,000 Nos confirmed with unload photos and a
   reported shortage (48,500 received) — awaiting admin **Close & Post**.
6. **Closed & posted** — PPC Cement 400 bags fully closed: GRN-2026-0004 recorded,
   invoice auto-matched, ₹1,93,520 posted to the Material Purchase ledger.

Notifications for CEO / Manager / site engineers mirror every step, and the same
pipeline exists for the Non-GST firm (AAC Blocks + Vitrified Tiles via Kolhapur
Build Mart, vendor login `patil2`).

## 8. Language support

The whole UI ships in **English, Marathi (मराठी) and Hindi (हिंदी)**. Every screen
has an EN / मर / हिं switcher (login pages, admin shell, all field apps, vendor
app, analyst console). The choice is remembered per device.
