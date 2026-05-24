import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
const Decimal = Prisma.Decimal;
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { InvoicesService } from '../invoices/invoices.service';

export interface PaymentInput {
  invoiceId: string;
  amount: string;
  currency: string;
  method: string;
  reference?: string;
  paidAt: string;
  notes?: string;
}

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly invoices: InvoicesService,
  ) {}

  async list(args: { invoiceId?: string; from?: string; to?: string }) {
    return this.prisma.tenantTx((tx) =>
      tx.payment.findMany({
        where: {
          invoiceId: args.invoiceId,
          ...(args.from || args.to
            ? {
                paidAt: {
                  ...(args.from ? { gte: new Date(args.from) } : {}),
                  ...(args.to ? { lte: new Date(args.to) } : {}),
                },
              }
            : {}),
        },
        include: { invoice: { select: { id: true, number: true } } },
        orderBy: { paidAt: 'desc' },
        take: 200,
      }),
    );
  }

  async create(orgId: string, userId: string, input: PaymentInput) {
    const created = await this.prisma.tenantTx(async (tx) => {
      const invoice = await tx.invoice.findUnique({ where: { id: input.invoiceId } });
      if (!invoice) throw new NotFoundException();
      if (invoice.status === 'VOID') {
        throw new NotFoundException({ message: 'Invoice is voided' });
      }
      // Optional sanity check: don't accept payments wildly larger than total.
      const max = new Decimal(invoice.grandTotal.toString()).times(2);
      if (new Decimal(input.amount).greaterThan(max)) {
        throw new NotFoundException({ message: 'Amount exceeds plausible maximum' });
      }
      const payment = await tx.payment.create({
        data: {
          orgId,
          invoiceId: input.invoiceId,
          amount: input.amount,
          currency: input.currency,
          method: input.method,
          reference: input.reference,
          paidAt: new Date(input.paidAt),
          notes: input.notes,
        },
      });
      return payment;
    }, orgId);

    await this.invoices.reconcileFromPayments(input.invoiceId, userId);
    this.audit.log({
      action: 'payment.create',
      entity: 'Payment',
      entityId: created.id,
      diff: { invoiceId: input.invoiceId, amount: input.amount },
    });
    return created;
  }

  async getOne(id: string) {
    const payment = await this.prisma.tenantTx((tx) =>
      tx.payment.findUnique({
        where: { id },
        include: {
          invoice: {
            select: {
              id: true,
              number: true,
              grandTotal: true,
              amountPaid: true,
              currency: true,
              client: { select: { id: true, name: true, email: true } },
            },
          },
        },
      }),
    );
    if (!payment) throw new NotFoundException();
    return payment;
  }

  async remove(id: string, userId: string) {
    const payment = await this.prisma.tenantTx((tx) =>
      tx.payment.findUnique({ where: { id } }),
    );
    if (!payment) throw new NotFoundException();
    await this.prisma.tenantTx((tx) => tx.payment.delete({ where: { id } }));
    await this.invoices.reconcileFromPayments(payment.invoiceId, userId);
    this.audit.log({ action: 'payment.delete', entity: 'Payment', entityId: id });
  }
}
