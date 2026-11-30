import { readFileSync } from 'fs'
import path from 'path'
import { PrismaClient } from '@prisma/client'

/**
 * This sandbox sometimes injects a stale process-level DATABASE_URL (pointing
 * at the old SQLite file) that would otherwise override .env. Next.js gives
 * process env priority over .env files, so if the URL is not a postgres://
 * string we repair it from .env before the first PrismaClient is created.
 * On Vercel/production DATABASE_URL is always correct, so this is a no-op.
 */
if (!process.env.DATABASE_URL?.startsWith('postgres')) {
  try {
    const envFile = readFileSync(path.join(process.cwd(), '.env'), 'utf8')
    for (const line of envFile.split('\n')) {
      const m = line.match(/^([A-Z0-9_]+)="(.*)"$/)
      if (m) {
        if (!process.env[m[1]] || !process.env[m[1]]!.startsWith('postgres')) {
          process.env[m[1]] = m[2]
        }
      }
    }
  } catch {
    /* no .env readable - keep whatever is set */
  }
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    // Query logging in dev only - keeps serverless logs clean in production.
    log: process.env.NODE_ENV === 'development' ? ['query'] : ['error'],
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
