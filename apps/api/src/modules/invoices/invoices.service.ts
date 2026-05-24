import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { Prisma, InvoiceStatus } from '@prisma/client';
const Decimal = Prisma.Decimal;
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { buildPage, decodeCursor, type CursorPage } from '../../common/pagination';
import { NumberingService } from '../documents/numbering.service';
import { recomputeDocument, type LineInputDto } from '../documents/totals.helper';
import { canTransition, INVOICE_LOCKED_FOR_EDIT } from './invoices.state';

export interface InvoiceInput {
  clientId: string;
  quotationId?: string;
  issueDate: string;
  dueDate: string;
  currency: string;
  exchangeRate?: number;
  notes?: string;
  termsConditions?: string;
  items: LineInputDto[];
}

@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly numbering: NumberingService,
  ) {}

  async list(args: {
    status?: InvoiceStatus;
    clientId?: string;
    from?: string;
    to?: string;
    overdueOnly?: boolean;
    cursor?: string;
    limit?: number;
  }): Promise<CursorPage<unknown>> {
    const limit = Math.min(Math.max(args.limit ?? 20, 1), 100);
    const where: Prisma.InvoiceWhereInput = {
      ...(args.status ? { status: args.status } : {}),
      ...(args.clientId ? { clientId: args.clientId } : {}),
      ...(args.from || args.to
        ? {
            issueDate: {
              ...(args.from ? { gte: new Date(args.from) } : {}),
              ...(args.to ? { lte: new Date(args.to) } : {}),
            },
          }
        : {}),
      ...(args.overdueOnly
        ? { status: { in: ['SENT', 'PARTIAL', 'OVERDUE'] }, dueDate: { lt: new Date() } }
        : {}),
    };

    const cursorId = decodeCursor(args.cursor);
    const rows = await this.prisma.tenantTx((tx) =>
      tx.invoice.findMany({
        where,
        include: { client: { select: { id: true, name: true } } },
        orderBy: [{ issueDate: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    );
    return buildPage(rows as { id: string }[], limit);
  }

  async getOne(id: string) {
    const invoice = await this.prisma.tenantTx((tx) =>
      tx.invoice.findUnique({
        where: { id },
        include: {
          client: true,
          items: { orderBy: { position: 'asc' } },
          payments: { orderBy: { paidAt: 'desc' } },
          events: { orderBy: { createdAt: 'desc' }, take: 50 },
        },
      }),
    );
    if (!invoice) throw new NotFoundException();
    return invoice;
  }

  async create(orgId: string, userId: string, input: InvoiceInput) {
    const { items, totals } = recomputeDocument(input.items);
    return this.prisma.tenantTx(async (tx) => {
      const number = await this.numbering.nextNumber(tx, orgId, 'INVOICE');
      const created = await tx.invoice.create({
        data: {
          orgId,
          number,
          clientId: input.clientId,
          quotationId: input.quotationId,
          status: 'DRAFT',
          issueDate: new Date(input.issueDate),
          dueDate: new Date(input.dueDate),
          currency: input.currency,
          exchangeRate: input.exchangeRate?.toFixed(6) ?? '1',
          notes: input.notes,
          termsConditions: input.termsConditions,
          subtotal: totals.subtotal,
          discountTotal: totals.discountTotal,
          taxTotal: totals.taxTotal,
          grandTotal: totals.grandTotal,
          createdById: userId,
          items: {
            create: items.map((i) => ({
              productId: i.productId,
              name: i.name,
              description: i.description,
              quantity: String(i.quantity),
              unitPrice: i.unitPrice,
              discountPct: String(i.discountPct ?? 0),
              taxRatePct: String(i.taxRatePct ?? 0),
              lineTotal: i.lineTotal,
              position: i.position,
            })),
          },
          events: { create: { type: 'CREATED', actorId: userId } },
        },
      });
      this.audit.log({ action: 'invoice.create', entity: 'Invoice', entityId: created.id });
      return created;
    }, orgId);
  }

  async update(id: string, userId: string, input: Partial<InvoiceInput>) {
    return this.prisma.tenantTx(async (tx) => {
      const existing = await tx.invoice.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException();
      if (INVOICE_LOCKED_FOR_EDIT.has(existing.status)) {
        throw new ConflictException({ code: 'INVOICE_LOCKED', detail: `status=${existing.status}` });
      }

      let totals;
      let itemsOp: Prisma.InvoiceUpdateInput['items'];
      if (input.items) {
        const computed = recomputeDocument(input.items);
        totals = computed.totals;
        itemsOp = {
          deleteMany: {},
          create: computed.items.map((i) => ({
            productId: i.productId,
            name: i.name,
            description: i.description,
            quantity: String(i.quantity),
            unitPrice: i.unitPrice,
            discountPct: String(i.discountPct ?? 0),
            taxRatePct: String(i.taxRatePct ?? 0),
            lineTotal: i.lineTotal,
            position: i.position,
          })),
        };
      }

      const updated = await tx.invoice.update({
        where: { id },
        data: {
          clientId: input.clientId,
          issueDate: input.issueDate ? new Date(input.issueDate) : undefined,
          dueDate: input.dueDate ? new Date(input.dueDate) : undefined,
          currency: input.currency,
          exchangeRate: input.exchangeRate?.toFixed(6),
          notes: input.notes,
          termsConditions: input.termsConditions,
          ...(totals
            ? {
                subtotal: totals.subtotal,
                discountTotal: totals.discountTotal,
                taxTotal: totals.taxTotal,
                grandTotal: totals.grandTotal,
              }
            : {}),
          ...(itemsOp ? { items: itemsOp } : {}),
          events: { create: { type: 'UPDATED', actorId: userId } },
        },
      });
      this.audit.log({ action: 'invoice.update', entity: 'Invoice', entityId: id });
      return updated;
    });
  }

  async delete(id: string) {
    return this.prisma.tenantTx(async (tx) => {
      const existing = await tx.invoice.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException();
      if (existing.status !== 'DRAFT') {
        throw new ConflictException({ code: 'ONLY_DRAFT_DELETABLE' });
      }
      await tx.invoice.delete({ where: { id } });
      this.audit.log({ action: 'invoice.delete', entity: 'Invoice', entityId: id });
    });
  }

  async transition(
    id: string,
    target: InvoiceStatus,
    userId: string | null,
    meta?: Record<string, unknown>,
  ) {
    return this.prisma.tenantTx(async (tx) => {
      const inv = await tx.invoice.findUnique({ where: { id } });
      if (!inv) throw new NotFoundException();
      if (!canTransition(inv.status, target)) {
        throw new ConflictException({
          code: 'INVALID_TRANSITION',
          detail: `${inv.status} → ${target}`,
        });
      }
      return tx.invoice.update({
        where: { id },
        data: {
          status: target,
          publicAccessToken:
            target === 'SENT' && !inv.publicAccessToken
              ? randomBytes(24).toString('base64url')
              : undefined,
          events: { create: { type: target, actorId: userId, meta: (meta ?? undefined) as Prisma.InputJsonValue | undefined } },
        },
      });
    });
  }

  /**
   * Recompute amountPaid from the Payment table and transition status if
   * appropriate. Called after Payment create/delete.
   */
  async reconcileFromPayments(invoiceId: string, userId: string | null = null) {
    return this.prisma.tenantTx(async (tx) => {
      const inv = await tx.invoice.findUnique({
        where: { id: invoiceId },
        include: { payments: true },
      });
      if (!inv) return;

      const paid = inv.payments.reduce<typeof Decimal.prototype>(
        (acc, p) => acc.plus(new Decimal(p.amount.toString())),
        new Decimal(0),
      );
      const grand = new Decimal(inv.grandTotal.toString());

      let nextStatus: InvoiceStatus = inv.status;
      if (paid.greaterThanOrEqualTo(grand) && grand.greaterThan(0)) nextStatus = 'PAID';
      else if (paid.greaterThan(0)) nextStatus = 'PARTIAL';
      else if (
        inv.status === 'PARTIAL' &&
        paid.equals(0) &&
        inv.dueDate < new Date()
      )
        nextStatus = 'OVERDUE';

      if (nextStatus !== inv.status) {
        await tx.invoice.update({
          where: { id: invoiceId },
          data: {
            status: nextStatus,
            amountPaid: paid.toFixed(2),
            events: {
              create: {
                type: nextStatus,
                actorId: userId,
                meta: { reconciledFromPayments: true },
              },
            },
          },
        });
      } else {
        await tx.invoice.update({
          where: { id: invoiceId },
          data: { amountPaid: paid.toFixed(2) },
        });
      }
    });
  }

  // ─── Public view ─────────────────────────────────────────
  async getPublic(token: string) {
    const inv = await this.prisma.invoice.findUnique({
      where: { publicAccessToken: token },
      include: {
        client: true,
        items: { orderBy: { position: 'asc' } },
        payments: { orderBy: { paidAt: 'desc' } },
        org: { include: { businessProfile: true } },
      },
    });
    if (!inv) throw new NotFoundException();
    return inv;
  }

  /** Cron-fireable: mark any past-due, unpaid invoice as OVERDUE. */
  async sweepOverdue() {
    const now = new Date();
    return this.prisma.invoice.updateMany({
      where: { status: { in: ['SENT', 'PARTIAL'] }, dueDate: { lt: now } },
      data: { status: 'OVERDUE' },
    });
  }
}
