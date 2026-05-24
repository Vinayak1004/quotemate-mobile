import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export type Range = '7d' | '30d' | '90d' | '12m';

const RANGE_DAYS: Record<Range, number> = { '7d': 7, '30d': 30, '90d': 90, '12m': 365 };

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  // ─── Overview KPIs ───────────────────────────────────────
  async overview(orgId: string) {
    return this.prisma.tenantTx(async (tx) => {
      const now = new Date();
      const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
      const startOfPrevMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));

      // Revenue = sum of grandTotal on PAID invoices, by issueDate window.
      const revenue = (start: Date, end: Date) =>
        tx.invoice.aggregate({
          where: { status: 'PAID', issueDate: { gte: start, lt: end } },
          _sum: { grandTotal: true },
        });

      const [thisMo, prevMo, outstanding, overdue, quotationsTotal, quotationsAccepted] =
        await Promise.all([
          revenue(startOfMonth, now),
          revenue(startOfPrevMonth, startOfMonth),
          tx.invoice.aggregate({
            where: { status: { in: ['SENT', 'PARTIAL', 'OVERDUE'] } },
            _sum: { grandTotal: true, amountPaid: true },
          }),
          tx.invoice.aggregate({
            where: { status: { in: ['SENT', 'PARTIAL', 'OVERDUE'] }, dueDate: { lt: now } },
            _sum: { grandTotal: true, amountPaid: true },
          }),
          tx.quotation.count({ where: { createdAt: { gte: startOfMonth } } }),
          tx.quotation.count({
            where: {
              createdAt: { gte: startOfMonth },
              status: { in: ['ACCEPTED', 'CONVERTED'] },
            },
          }),
        ]);

      const thisMoTotal = new Prisma.Decimal(thisMo._sum.grandTotal?.toString() ?? '0');
      const prevMoTotal = new Prisma.Decimal(prevMo._sum.grandTotal?.toString() ?? '0');
      const delta = prevMoTotal.isZero()
        ? null
        : thisMoTotal.minus(prevMoTotal).dividedBy(prevMoTotal).times(100).toFixed(1);

      const outstandingDue = new Prisma.Decimal(outstanding._sum.grandTotal?.toString() ?? '0')
        .minus(outstanding._sum.amountPaid?.toString() ?? '0');
      const overdueDue = new Prisma.Decimal(overdue._sum.grandTotal?.toString() ?? '0')
        .minus(overdue._sum.amountPaid?.toString() ?? '0');

      const conversion =
        quotationsTotal === 0 ? null : Math.round((quotationsAccepted / quotationsTotal) * 100);

      return {
        revenueThisMonth: thisMoTotal.toFixed(2),
        revenuePrevMonth: prevMoTotal.toFixed(2),
        revenueDeltaPct: delta,
        outstanding: outstandingDue.toFixed(2),
        overdue: overdueDue.toFixed(2),
        quotationConversionPct: conversion,
      };
    }, orgId);
  }

  // ─── Revenue time-series ─────────────────────────────────
  async revenueSeries(orgId: string, range: Range = '30d') {
    const days = RANGE_DAYS[range];
    const bucket = range === '12m' ? 'month' : 'day';
    return this.prisma.tenantTx(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ bucket: Date; total: string }>>(Prisma.sql`
        SELECT date_trunc(${bucket}, "issueDate")::date AS bucket,
               COALESCE(SUM("grandTotal"), 0)::text   AS total
        FROM "Invoice"
        WHERE "orgId" = ${orgId}::uuid
          AND status = 'PAID'
          AND "issueDate" >= NOW() - make_interval(days => ${days}::int)
        GROUP BY 1
        ORDER BY 1 ASC
      `);
      return rows.map((r) => ({ at: r.bucket, total: r.total }));
    }, orgId);
  }

  // ─── Top clients ─────────────────────────────────────────
  async topClients(orgId: string, limit = 5) {
    return this.prisma.tenantTx(async (tx) => {
      const rows = await tx.$queryRaw<
        Array<{ clientId: string; name: string; total: string; invoices: bigint }>
      >(Prisma.sql`
        SELECT c.id AS "clientId",
               c.name,
               COALESCE(SUM(i."grandTotal"), 0)::text AS total,
               COUNT(i.id) AS invoices
        FROM "Client" c
        LEFT JOIN "Invoice" i ON i."clientId" = c.id AND i.status IN ('PAID','PARTIAL','SENT','OVERDUE')
        WHERE c."orgId" = ${orgId}::uuid
        GROUP BY c.id, c.name
        ORDER BY COALESCE(SUM(i."grandTotal"), 0) DESC
        LIMIT ${limit}
      `);
      return rows.map((r) => ({ ...r, invoices: Number(r.invoices) }));
    }, orgId);
  }

  // ─── Top products ────────────────────────────────────────
  async topProducts(orgId: string, limit = 5) {
    return this.prisma.tenantTx(async (tx) => {
      const rows = await tx.$queryRaw<
        Array<{ productId: string | null; name: string; revenue: string; qty: string }>
      >(Prisma.sql`
        SELECT ii."productId",
               COALESCE(p.name, ii.name)                    AS name,
               SUM(ii."lineTotal")::text                    AS revenue,
               SUM(ii.quantity)::text                       AS qty
        FROM "InvoiceItem" ii
        JOIN "Invoice"  i ON i.id = ii."invoiceId" AND i.status = 'PAID'
        LEFT JOIN "Product" p ON p.id = ii."productId"
        WHERE i."orgId" = ${orgId}::uuid
        GROUP BY ii."productId", COALESCE(p.name, ii.name)
        ORDER BY SUM(ii."lineTotal") DESC
        LIMIT ${limit}
      `);
      return rows;
    }, orgId);
  }

  // ─── Aging report (outstanding receivables) ──────────────
  async aging(orgId: string) {
    return this.prisma.tenantTx(async (tx) => {
      const rows = await tx.$queryRaw<
        Array<{ bucket: string; total: string; count: bigint }>
      >(Prisma.sql`
        SELECT
          CASE
            WHEN "dueDate" >= CURRENT_DATE                                THEN 'current'
            WHEN "dueDate" >= CURRENT_DATE - INTERVAL '30 days'            THEN '1-30'
            WHEN "dueDate" >= CURRENT_DATE - INTERVAL '60 days'            THEN '31-60'
            WHEN "dueDate" >= CURRENT_DATE - INTERVAL '90 days'            THEN '61-90'
            ELSE '90+'
          END                                       AS bucket,
          COALESCE(SUM("grandTotal" - "amountPaid"), 0)::text AS total,
          COUNT(*)                                  AS count
        FROM "Invoice"
        WHERE "orgId" = ${orgId}::uuid
          AND status IN ('SENT','PARTIAL','OVERDUE')
        GROUP BY bucket
      `);
      return rows.map((r) => ({ ...r, count: Number(r.count) }));
    }, orgId);
  }

  // ─── Tax summary ─────────────────────────────────────────
  async taxSummary(orgId: string, from?: string, to?: string) {
    return this.prisma.tenantTx(async (tx) => {
      const fromDate = from ? new Date(from) : new Date(Date.UTC(new Date().getUTCFullYear(), 0, 1));
      const toDate = to ? new Date(to) : new Date();
      const rows = await tx.invoice.aggregate({
        where: {
          status: { in: ['PAID', 'PARTIAL', 'SENT', 'OVERDUE'] },
          issueDate: { gte: fromDate, lte: toDate },
        },
        _sum: { subtotal: true, taxTotal: true, grandTotal: true },
        _count: { _all: true },
      });
      return {
        from: fromDate,
        to: toDate,
        invoices: rows._count._all,
        subtotal: rows._sum.subtotal?.toString() ?? '0',
        taxTotal: rows._sum.taxTotal?.toString() ?? '0',
        grandTotal: rows._sum.grandTotal?.toString() ?? '0',
      };
    }, orgId);
  }
}
