import { ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

interface PlanFeatures {
  aiCreditsMonthly?: number; // -1 = unlimited
  [k: string]: unknown;
}

export interface UsageSnapshot {
  used: number;
  cap: number | 'unlimited';
  remaining: number | 'unlimited';
  periodStart: Date;
}

/**
 * Tracks per-org AI consumption and enforces monthly caps before each call.
 *
 * "Credits" map 1:1 to AI invocations (not tokens). A single quotation
 * generation = 1 credit; a single autofill = 1 credit. Token usage and
 * dollar cost are tracked separately in AiUsage for analytics.
 */
@Injectable()
export class AiCreditsService {
  constructor(private readonly prisma: PrismaService) {}

  async assertCanSpend(orgId: string): Promise<UsageSnapshot> {
    const snapshot = await this.snapshot(orgId);
    if (snapshot.cap !== 'unlimited' && snapshot.used >= snapshot.cap) {
      throw new ForbiddenException({
        code: 'INSUFFICIENT_AI_CREDITS',
        detail: `Monthly cap of ${snapshot.cap} reached`,
      });
    }
    return snapshot;
  }

  async record(args: {
    orgId: string;
    userId: string;
    feature: 'QUOTATION_FROM_PROMPT' | 'SUGGEST_PRODUCT' | 'AUTOFILL';
    model: string;
    tokensIn: number;
    tokensOut: number;
    costCents: number;
    latencyMs: number;
    meta?: Record<string, unknown>;
  }) {
    await this.prisma.aiUsage.create({
      data: {
        orgId: args.orgId,
        userId: args.userId,
        feature: args.feature,
        model: args.model,
        tokensIn: args.tokensIn,
        tokensOut: args.tokensOut,
        costCents: args.costCents,
        latencyMs: args.latencyMs,
        meta: (args.meta ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });
  }

  async snapshot(orgId: string): Promise<UsageSnapshot> {
    const periodStart = startOfMonth(new Date());
    const [sub, used] = await Promise.all([
      this.prisma.subscription.findUnique({
        where: { orgId },
        include: { plan: true },
      }),
      this.prisma.aiUsage.count({
        where: { orgId, createdAt: { gte: periodStart } },
      }),
    ]);

    const features = (sub?.plan.features as PlanFeatures | null) ?? {};
    const cap = features.aiCreditsMonthly ?? 0;
    if (cap === -1) {
      return { used, cap: 'unlimited', remaining: 'unlimited', periodStart };
    }
    return { used, cap, remaining: Math.max(0, cap - used), periodStart };
  }
}

function startOfMonth(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
}
