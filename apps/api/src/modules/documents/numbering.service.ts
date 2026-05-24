import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { formatNumber, shouldResetSequence } from '@quotemate/utils';
import type { TxClient } from '../../prisma/prisma.service';

/**
 * Atomic document numbering. Must be called within an existing tenantTx so
 * RLS + the row-level lock are scoped to the calling org.
 *
 * Algorithm (race-safe):
 *   1. SELECT … FOR UPDATE on (orgId, kind) — serializes concurrent callers.
 *   2. If resetPolicy fires, set nextValue = 1 and resetAt = now.
 *   3. Format the number using the stored pattern.
 *   4. UPDATE nextValue = nextValue + 1.
 *   5. Return the formatted number.
 */
@Injectable()
export class NumberingService {
  async nextNumber(
    tx: TxClient,
    orgId: string,
    kind: 'QUOTATION' | 'INVOICE',
  ): Promise<string> {
    // Postgres row lock — serializes concurrent sequence consumers per org/kind.
    const [seq] = await (tx as unknown as Prisma.TransactionClient).$queryRaw<
      Array<{
        id: string;
        prefix: string;
        pattern: string;
        nextValue: number;
        resetPolicy: 'NEVER' | 'YEARLY' | 'MONTHLY';
        resetAt: Date | null;
      }>
    >(Prisma.sql`
      SELECT id, prefix, pattern, "nextValue", "resetPolicy", "resetAt"
      FROM "NumberSequence"
      WHERE "orgId" = ${orgId}::uuid AND kind = ${kind}
      FOR UPDATE
    `);

    if (!seq) {
      throw new Error(`No NumberSequence configured for org=${orgId} kind=${kind}`);
    }

    const now = new Date();
    let value = seq.nextValue;
    let resetAt = seq.resetAt;
    if (shouldResetSequence(seq.resetPolicy, seq.resetAt, now)) {
      value = 1;
      resetAt = now;
    }

    const formatted = formatNumber(seq.pattern, {
      prefix: seq.prefix,
      date: now,
      seq: value,
    });

    await (tx as unknown as Prisma.TransactionClient).$executeRaw(Prisma.sql`
      UPDATE "NumberSequence"
      SET "nextValue" = ${value + 1}, "resetAt" = ${resetAt}
      WHERE id = ${seq.id}::uuid
    `);

    return formatted;
  }
}
