import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { AsyncLocalStorage } from 'node:async_hooks';

export interface TenantContext {
  orgId?: string;
  userId?: string;
}

export const tenantStorage = new AsyncLocalStorage<TenantContext>();

export type TxClient = Omit<
  PrismaClient,
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'
>;

/**
 * RLS-aware Prisma client.
 *
 * Tenant isolation is enforced in Postgres via row-level security policies
 * (see prisma/migrations/*_rls). At the application layer, callers use
 * `prisma.tenantTx(cb)` (or `prisma.t()`) which:
 *   1. Opens an interactive transaction.
 *   2. Sets `SET LOCAL app.org_id = '<orgId>'`.
 *   3. Runs the callback against the tx client.
 *
 * For operations that must cross tenants (auth/signup, billing webhooks),
 * use the raw `prisma.user.*` / `prisma.organization.*` calls directly —
 * those tables either have no RLS, or you must opt-in via `unsafeWithoutRls()`.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    super({
      log: [
        { emit: 'event', level: 'warn' },
        { emit: 'event', level: 'error' },
      ],
    });
  }

  async onModuleInit() {
    await this.$connect();
  }
  async onModuleDestroy() {
    await this.$disconnect();
  }

  /** Run a callback inside an org-scoped transaction. */
  async tenantTx<T>(cb: (tx: TxClient) => Promise<T>, orgId?: string): Promise<T> {
    const resolved = orgId ?? tenantStorage.getStore()?.orgId;
    if (!resolved) {
      throw new Error('tenantTx requires an orgId (either argument or AsyncLocalStorage context)');
    }
    return this.$transaction(async (tx) => {
      // Postgres validates the UUID literal — defends against injection.
      await tx.$executeRawUnsafe(`SET LOCAL app.org_id = '${resolved}'`);
      return cb(tx as unknown as TxClient);
    });
  }

  /** Shorthand alias. */
  t<T>(cb: (tx: TxClient) => Promise<T>, orgId?: string): Promise<T> {
    return this.tenantTx(cb, orgId);
  }

  /** Establish the AsyncLocalStorage tenant context for a request. */
  withTenant<T>(ctx: TenantContext, fn: () => Promise<T>): Promise<T> {
    return tenantStorage.run(ctx, fn);
  }
}

export type { Prisma };
