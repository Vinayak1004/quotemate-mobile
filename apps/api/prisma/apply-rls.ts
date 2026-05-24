/**
 * Apply RLS policies after the initial Prisma migration.
 * Run with: `pnpm --filter @quotemate/api db:rls`
 *
 * Idempotent — re-running drops and recreates policies safely.
 */
import { PrismaClient } from '@prisma/client';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

async function main() {
  const prisma = new PrismaClient();
  try {
    const sql = readFileSync(join(__dirname, 'rls.sql'), 'utf8');
    // Split on semicolons that end top-level statements (not inside $$ blocks).
    // We split on the boundary between the CREATE FUNCTION and the DO block.
    const parts = sql.split(/;\s*(?=DO\s+\$\$)/);
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed) {
        await prisma.$executeRawUnsafe(trimmed);
      }
    }
    console.log('✓ RLS policies applied');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
