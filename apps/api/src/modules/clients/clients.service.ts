import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { buildPage, decodeCursor, type CursorPage } from '../../common/pagination';

export interface ClientInput {
  name: string;
  displayName?: string;
  email?: string;
  phone?: string;
  taxId?: string;
  notes?: string;
  billingAddress?: Record<string, unknown>;
  shippingAddress?: Record<string, unknown>;
}

@Injectable()
export class ClientsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(args: {
    q?: string;
    includeArchived?: boolean;
    cursor?: string;
    limit?: number;
  }): Promise<CursorPage<unknown>> {
    const limit = Math.min(Math.max(args.limit ?? 20, 1), 100);
    const where: Prisma.ClientWhereInput = {
      archived: args.includeArchived ? undefined : false,
      ...(args.q
        ? {
            OR: [
              { name: { contains: args.q, mode: 'insensitive' } },
              { displayName: { contains: args.q, mode: 'insensitive' } },
              { email: { contains: args.q, mode: 'insensitive' } },
              { phone: { contains: args.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const cursorId = decodeCursor(args.cursor);

    const rows = await this.prisma.tenantTx((tx) =>
      tx.client.findMany({
        where,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        take: limit + 1,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    );
    return buildPage(rows as { id: string }[], limit);
  }

  async getOne(id: string) {
    const client = await this.prisma.tenantTx((tx) =>
      tx.client.findUnique({ where: { id } }),
    );
    if (!client) throw new NotFoundException();
    return client;
  }

  async create(orgId: string, input: ClientInput) {
    const created = await this.prisma.tenantTx((tx) =>
      tx.client.create({
        data: {
          orgId,
          name: input.name,
          displayName: input.displayName,
          email: input.email,
          phone: input.phone,
          taxId: input.taxId,
          notes: input.notes,
          billingAddress: input.billingAddress as Prisma.InputJsonValue | undefined,
          shippingAddress: input.shippingAddress as Prisma.InputJsonValue | undefined,
        },
      }),
    );
    this.audit.log({ action: 'client.create', entity: 'Client', entityId: created.id });
    return created;
  }

  async update(id: string, input: Partial<ClientInput>) {
    const updated = await this.prisma.tenantTx((tx) =>
      tx.client.update({
        where: { id },
        data: {
          ...input,
          billingAddress: input.billingAddress as Prisma.InputJsonValue | undefined,
          shippingAddress: input.shippingAddress as Prisma.InputJsonValue | undefined,
        },
      }),
    );
    this.audit.log({ action: 'client.update', entity: 'Client', entityId: id });
    return updated;
  }

  async archive(id: string) {
    await this.prisma.tenantTx((tx) =>
      tx.client.update({ where: { id }, data: { archived: true } }),
    );
    this.audit.log({ action: 'client.archive', entity: 'Client', entityId: id });
  }

  async restore(id: string) {
    await this.prisma.tenantTx((tx) =>
      tx.client.update({ where: { id }, data: { archived: false } }),
    );
    this.audit.log({ action: 'client.restore', entity: 'Client', entityId: id });
  }

  /**
   * Activity timeline: union of quotations, invoices and payments for this
   * client, returned in reverse-chronological order. Bounded to last 200
   * entries — full history paginates client-side via the dedicated list APIs.
   */
  async timeline(id: string) {
    return this.prisma.tenantTx(async (tx) => {
      const [quotations, invoices, payments] = await Promise.all([
        tx.quotation.findMany({
          where: { clientId: id },
          select: { id: true, number: true, status: true, grandTotal: true, currency: true, issueDate: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
          take: 100,
        }),
        tx.invoice.findMany({
          where: { clientId: id },
          select: { id: true, number: true, status: true, grandTotal: true, amountPaid: true, currency: true, issueDate: true, dueDate: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
          take: 100,
        }),
        tx.payment.findMany({
          where: { invoice: { clientId: id } },
          select: { id: true, amount: true, currency: true, method: true, paidAt: true, invoiceId: true, createdAt: true },
          orderBy: { paidAt: 'desc' },
          take: 100,
        }),
      ]);

      type Entry = { kind: 'QUOTATION' | 'INVOICE' | 'PAYMENT'; at: Date; data: unknown };
      const merged: Entry[] = [
        ...quotations.map((q) => ({ kind: 'QUOTATION' as const, at: q.createdAt, data: q })),
        ...invoices.map((i) => ({ kind: 'INVOICE' as const, at: i.createdAt, data: i })),
        ...payments.map((p) => ({ kind: 'PAYMENT' as const, at: p.createdAt, data: p })),
      ];
      merged.sort((a, b) => b.at.getTime() - a.at.getTime());
      return merged.slice(0, 200);
    });
  }
}
