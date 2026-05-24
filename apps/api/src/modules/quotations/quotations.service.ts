import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { Prisma, QuotationStatus, type Quotation } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { buildPage, decodeCursor, type CursorPage } from '../../common/pagination';
import { NumberingService } from '../documents/numbering.service';
import { recomputeDocument, type LineInputDto } from '../documents/totals.helper';
import { canTransition, QUOTATION_LOCKED } from './quotations.state';

export interface QuotationInput {
  clientId: string;
  issueDate: string;     // YYYY-MM-DD
  validUntil: string;
  currency: string;
  exchangeRate?: number;
  notes?: string;
  termsConditions?: string;
  items: LineInputDto[];
}

@Injectable()
export class QuotationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly numbering: NumberingService,
  ) {}

  // ─── List ────────────────────────────────────────────────
  async list(args: {
    status?: QuotationStatus;
    clientId?: string;
    from?: string;
    to?: string;
    cursor?: string;
    limit?: number;
  }): Promise<CursorPage<unknown>> {
    const limit = Math.min(Math.max(args.limit ?? 20, 1), 100);
    const where: Prisma.QuotationWhereInput = {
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
    };

    const cursorId = decodeCursor(args.cursor);
    const rows = await this.prisma.tenantTx((tx) =>
      tx.quotation.findMany({
        where,
        include: { client: { select: { id: true, name: true } } },
        orderBy: [{ issueDate: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    );
    return buildPage(rows as { id: string }[], limit);
  }

  // ─── Get ─────────────────────────────────────────────────
  async getOne(id: string) {
    const q = await this.prisma.tenantTx((tx) =>
      tx.quotation.findUnique({
        where: { id },
        include: {
          client: true,
          items: { orderBy: { position: 'asc' } },
          events: { orderBy: { createdAt: 'desc' }, take: 50 },
        },
      }),
    );
    if (!q) throw new NotFoundException();
    return q;
  }

  // ─── Create ──────────────────────────────────────────────
  async create(orgId: string, userId: string, input: QuotationInput) {
    const { items, totals } = recomputeDocument(input.items);

    return this.prisma.tenantTx(async (tx) => {
      const number = await this.numbering.nextNumber(tx, orgId, 'QUOTATION');
      const created = await tx.quotation.create({
        data: {
          orgId,
          number,
          clientId: input.clientId,
          status: QuotationStatus.DRAFT,
          issueDate: new Date(input.issueDate),
          validUntil: new Date(input.validUntil),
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
      this.audit.log({ action: 'quotation.create', entity: 'Quotation', entityId: created.id });
      return created;
    }, orgId);
  }

  // ─── Update ──────────────────────────────────────────────
  async update(id: string, userId: string, input: Partial<QuotationInput>) {
    return this.prisma.tenantTx(async (tx) => {
      const existing = await tx.quotation.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException();
      if (QUOTATION_LOCKED.has(existing.status)) {
        throw new ConflictException({ code: 'QUOTATION_LOCKED', detail: `status=${existing.status}` });
      }

      let updateItems: Prisma.QuotationUpdateInput['items'];
      let totals;
      if (input.items) {
        const computed = recomputeDocument(input.items);
        totals = computed.totals;
        updateItems = {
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

      const updated = await tx.quotation.update({
        where: { id },
        data: {
          clientId: input.clientId,
          issueDate: input.issueDate ? new Date(input.issueDate) : undefined,
          validUntil: input.validUntil ? new Date(input.validUntil) : undefined,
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
          ...(updateItems ? { items: updateItems } : {}),
          events: { create: { type: 'UPDATED', actorId: userId } },
        },
      });
      this.audit.log({ action: 'quotation.update', entity: 'Quotation', entityId: id });
      return updated;
    });
  }

  // ─── Delete (only DRAFT) ─────────────────────────────────
  async delete(id: string) {
    return this.prisma.tenantTx(async (tx) => {
      const existing = await tx.quotation.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException();
      if (existing.status !== 'DRAFT') {
        throw new ConflictException({ code: 'ONLY_DRAFT_DELETABLE' });
      }
      await tx.quotation.delete({ where: { id } });
      this.audit.log({ action: 'quotation.delete', entity: 'Quotation', entityId: id });
    });
  }

  // ─── Duplicate ───────────────────────────────────────────
  async duplicate(id: string, orgId: string, userId: string) {
    return this.prisma.tenantTx(async (tx) => {
      const src = await tx.quotation.findUnique({
        where: { id },
        include: { items: { orderBy: { position: 'asc' } } },
      });
      if (!src) throw new NotFoundException();

      const number = await this.numbering.nextNumber(tx, orgId, 'QUOTATION');
      const today = new Date();
      const validity = Math.max(
        1,
        Math.round((src.validUntil.getTime() - src.issueDate.getTime()) / 86_400_000),
      );

      const created = await tx.quotation.create({
        data: {
          orgId,
          number,
          clientId: src.clientId,
          status: 'DRAFT',
          issueDate: today,
          validUntil: new Date(today.getTime() + validity * 86_400_000),
          currency: src.currency,
          exchangeRate: src.exchangeRate,
          notes: src.notes,
          termsConditions: src.termsConditions,
          subtotal: src.subtotal,
          discountTotal: src.discountTotal,
          taxTotal: src.taxTotal,
          grandTotal: src.grandTotal,
          createdById: userId,
          items: {
            create: src.items.map((i) => ({
              productId: i.productId,
              name: i.name,
              description: i.description,
              quantity: i.quantity,
              unitPrice: i.unitPrice,
              discountPct: i.discountPct,
              taxRatePct: i.taxRatePct,
              lineTotal: i.lineTotal,
              position: i.position,
            })),
          },
          events: { create: { type: 'CREATED', actorId: userId, meta: { duplicatedFrom: src.id } } },
        },
      });
      this.audit.log({
        action: 'quotation.duplicate',
        entity: 'Quotation',
        entityId: created.id,
        diff: { sourceId: src.id },
      });
      return created;
    }, orgId);
  }

  // ─── State transitions ───────────────────────────────────
  async transition(
    id: string,
    target: QuotationStatus,
    userId: string | null,
    meta?: Record<string, unknown>,
  ): Promise<Quotation> {
    return this.prisma.tenantTx(async (tx) => {
      const q = await tx.quotation.findUnique({ where: { id } });
      if (!q) throw new NotFoundException();
      if (!canTransition(q.status, target)) {
        throw new ConflictException({
          code: 'INVALID_TRANSITION',
          detail: `${q.status} → ${target}`,
        });
      }
      const updated = await tx.quotation.update({
        where: { id },
        data: {
          status: target,
          publicAccessToken:
            target === 'SENT' && !q.publicAccessToken
              ? randomBytes(24).toString('base64url')
              : undefined,
          events: { create: { type: target, actorId: userId, meta: (meta ?? undefined) as Prisma.InputJsonValue | undefined } },
        },
      });
      this.audit.log({
        action: `quotation.${target.toLowerCase()}`,
        entity: 'Quotation',
        entityId: id,
        diff: { from: q.status, to: target },
      });
      return updated;
    });
  }

  // ─── Public view (no auth) ───────────────────────────────
  async getPublic(token: string) {
    const q = await this.prisma.quotation.findUnique({
      where: { publicAccessToken: token },
      include: {
        client: true,
        items: { orderBy: { position: 'asc' } },
        org: { include: { businessProfile: true } },
      },
    });
    if (!q) throw new NotFoundException();
    // Fire-and-forget: capture VIEWED if first time
    if (q.status === 'SENT') {
      void this.prisma.quotation
        .update({
          where: { id: q.id },
          data: {
            status: 'VIEWED',
            events: { create: { type: 'VIEWED', meta: { source: 'public_link' } } },
          },
        })
        .catch(() => undefined);
    }
    return q;
  }

  // ─── Convert to invoice (idempotent) ─────────────────────
  async convertToInvoice(id: string, orgId: string, userId: string, dueInDays = 14) {
    return this.prisma.tenantTx(async (tx) => {
      const q = await tx.quotation.findUnique({
        where: { id },
        include: { items: { orderBy: { position: 'asc' } } },
      });
      if (!q) throw new NotFoundException();
      if (q.status === 'CONVERTED' && q.convertedInvoiceId) {
        // Idempotent: return the already-converted invoice.
        const existing = await tx.invoice.findUnique({ where: { id: q.convertedInvoiceId } });
        if (existing) return existing;
      }
      if (!canTransition(q.status, 'CONVERTED') && q.status !== 'ACCEPTED') {
        throw new ConflictException({ code: 'NOT_ACCEPTED' });
      }

      const number = await this.numbering.nextNumber(tx, orgId, 'INVOICE');
      const now = new Date();
      const invoice = await tx.invoice.create({
        data: {
          orgId,
          number,
          clientId: q.clientId,
          quotationId: q.id,
          status: 'DRAFT',
          issueDate: now,
          dueDate: new Date(now.getTime() + dueInDays * 86_400_000),
          currency: q.currency,
          exchangeRate: q.exchangeRate,
          subtotal: q.subtotal,
          discountTotal: q.discountTotal,
          taxTotal: q.taxTotal,
          grandTotal: q.grandTotal,
          notes: q.notes,
          termsConditions: q.termsConditions,
          createdById: userId,
          items: {
            create: q.items.map((i) => ({
              productId: i.productId,
              name: i.name,
              description: i.description,
              quantity: i.quantity,
              unitPrice: i.unitPrice,
              discountPct: i.discountPct,
              taxRatePct: i.taxRatePct,
              lineTotal: i.lineTotal,
              position: i.position,
            })),
          },
          events: { create: { type: 'CREATED', actorId: userId, meta: { fromQuotation: q.id } } },
        },
      });

      await tx.quotation.update({
        where: { id: q.id },
        data: {
          status: 'CONVERTED',
          convertedInvoiceId: invoice.id,
          events: {
            create: { type: 'CONVERTED', actorId: userId, meta: { invoiceId: invoice.id } },
          },
        },
      });

      this.audit.log({
        action: 'quotation.convert',
        entity: 'Quotation',
        entityId: q.id,
        diff: { invoiceId: invoice.id },
      });
      return invoice;
    }, orgId);
  }
}
