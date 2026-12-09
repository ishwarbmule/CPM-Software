import { readFileSync } from 'fs'
import { PrismaClient } from '@prisma/client'
// Repair stale injected DATABASE_URL the same way src/lib/db.ts does.
if (!process.env.DATABASE_URL?.startsWith('postgres')) {
  const envFile = readFileSync('.env', 'utf8')
  for (const line of envFile.split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)="(.*)"$/)
    if (m && m[1] === 'DATABASE_URL') process.env.DATABASE_URL = m[2]
  }
}
export const p = new PrismaClient()
