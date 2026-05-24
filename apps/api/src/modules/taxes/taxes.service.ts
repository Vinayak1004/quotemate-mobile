import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';

export interface TaxRateInput {
  name: string;
  rate: number;
  compound?: boolean;
  inclusive?: boolean;
}

@Injectable()
export class TaxesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  list(includeArchived = false) {
    return this.prisma.tenantTx((tx) =>
      tx.taxRate.findMany({
        where: includeArchived ? {} : { archived: false },
        orderBy: { name: 'asc' },
      }),
    );
  }

  async create(orgId: string, input: TaxRateInput) {
    const created = await this.prisma.tenantTx((tx) =>
      tx.taxRate.create({
        data: {
          orgId,
          name: input.name,
          rate: input.rate.toFixed(3),
          compound: input.compound ?? false,
          inclusive: input.inclusive ?? false,
        },
      }),
    );
    this.audit.log({ action: 'tax_rate.create', entity: 'TaxRate', entityId: created.id });
    return created;
  }

  async update(id: string, input: Partial<TaxRateInput>) {
    const existing = await this.prisma.tenantTx((tx) => tx.taxRate.findUnique({ where: { id } }));
    if (!existing) throw new NotFoundException();
    const updated = await this.prisma.tenantTx((tx) =>
      tx.taxRate.update({
        where: { id },
        data: {
          name: input.name,
          rate: input.rate !== undefined ? input.rate.toFixed(3) : undefined,
          compound: input.compound,
          inclusive: input.inclusive,
        },
      }),
    );
    this.audit.log({ action: 'tax_rate.update', entity: 'TaxRate', entityId: id });
    return updated;
  }

  async archive(id: string) {
    await this.prisma.tenantTx((tx) =>
      tx.taxRate.update({ where: { id }, data: { archived: true } }),
    );
    this.audit.log({ action: 'tax_rate.archive', entity: 'TaxRate', entityId: id });
  }
}
