import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import type { BusinessProfileDto } from '@quotemate/shared-schemas';

export interface BankAccountInput {
  accountName: string;
  accountNumber: string;
  iban?: string;
  swift?: string;
  bankName: string;
  bankAddress?: string;
  isDefault?: boolean;
}

@Injectable()
export class BusinessProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async get(orgId: string) {
    const profile = await this.prisma.tenantTx(
      (tx) =>
        tx.businessProfile.findUnique({
          where: { orgId },
          include: { bankAccounts: { orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }] } },
        }),
      orgId,
    );
    if (!profile) throw new NotFoundException();
    return profile;
  }

  async upsert(orgId: string, dto: BusinessProfileDto) {
    const { line1, line2, city, state, postalCode, country, ...rest } = {
      ...dto,
      line1: undefined,
      line2: undefined,
      city: undefined,
      state: undefined,
      postalCode: undefined,
      country: undefined,
    } as BusinessProfileDto & {
      line1?: string;
      line2?: string;
      city?: string;
      state?: string;
      postalCode?: string;
      country?: string;
    };

    // shared-schemas spreads address fields onto the DTO; map them to model columns.
    const updated = await this.prisma.tenantTx(
      (tx) =>
        tx.businessProfile.update({
          where: { orgId },
          data: {
            ...rest,
            addressLine1: dto.line1 ?? null,
            addressLine2: dto.line2 ?? null,
            city: dto.city ?? null,
            state: dto.state ?? null,
            postalCode: dto.postalCode ?? null,
            country: dto.country ?? null,
          },
        }),
      orgId,
    );
    this.audit.log({ action: 'business_profile.update', entity: 'BusinessProfile', entityId: orgId });
    return updated;
  }

  // ─── Bank accounts ───────────────────────────────────────
  async listBank(orgId: string) {
    return this.prisma.tenantTx(
      (tx) =>
        tx.bankAccount.findMany({
          where: { orgId },
          orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
        }),
      orgId,
    );
  }

  async createBank(orgId: string, input: BankAccountInput) {
    return this.prisma.tenantTx(async (tx) => {
      if (input.isDefault) {
        await tx.bankAccount.updateMany({ where: { orgId }, data: { isDefault: false } });
      }
      const created = await tx.bankAccount.create({ data: { orgId, ...input } });
      this.audit.log({ action: 'bank_account.create', entity: 'BankAccount', entityId: created.id });
      return created;
    }, orgId);
  }

  async updateBank(orgId: string, id: string, input: Partial<BankAccountInput>) {
    return this.prisma.tenantTx(async (tx) => {
      if (input.isDefault) {
        await tx.bankAccount.updateMany({ where: { orgId }, data: { isDefault: false } });
      }
      const updated = await tx.bankAccount.update({ where: { id }, data: input });
      this.audit.log({ action: 'bank_account.update', entity: 'BankAccount', entityId: id });
      return updated;
    }, orgId);
  }

  async deleteBank(orgId: string, id: string) {
    await this.prisma.tenantTx((tx) => tx.bankAccount.delete({ where: { id } }), orgId);
    this.audit.log({ action: 'bank_account.delete', entity: 'BankAccount', entityId: id });
  }
}
