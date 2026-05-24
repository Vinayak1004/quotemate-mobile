import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import {
  buildPage,
  decodeCursor,
  type CursorPage,
} from '../../common/pagination';

export interface ListProductsArgs {
  q?: string;
  category?: string;
  includeArchived?: boolean;
  cursor?: string;
  limit?: number;
}

export interface ProductInput {
  sku?: string;
  name: string;
  description?: string;
  unit?: string;
  unitPrice: string;     // decimal as string
  currency: string;
  hsnSac?: string;
  category?: string;
  taxRateId?: string;
}

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(args: ListProductsArgs): Promise<CursorPage<unknown>> {
    const limit = Math.min(Math.max(args.limit ?? 20, 1), 100);
    const where: Prisma.ProductWhereInput = {
      archived: args.includeArchived ? undefined : false,
      ...(args.q
        ? {
            OR: [
              { name: { contains: args.q, mode: 'insensitive' } },
              { sku: { contains: args.q, mode: 'insensitive' } },
              { description: { contains: args.q, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(args.category ? { category: args.category } : {}),
    };

    const cursorId = decodeCursor(args.cursor);
    const rows = await this.prisma.tenantTx((tx) =>
      tx.product.findMany({
        where,
        include: { taxRate: { select: { id: true, name: true, rate: true } } },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        take: limit + 1,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    );
    return buildPage(rows as { id: string }[], limit);
  }

  async getOne(id: string) {
    const product = await this.prisma.tenantTx((tx) =>
      tx.product.findUnique({ where: { id }, include: { taxRate: true } }),
    );
    if (!product) throw new NotFoundException();
    return product;
  }

  async create(orgId: string, input: ProductInput) {
    const created = await this.prisma.tenantTx((tx) =>
      tx.product.create({
        data: { orgId, ...input },
      }),
    );
    this.audit.log({ action: 'product.create', entity: 'Product', entityId: created.id });
    return created;
  }

  async update(id: string, input: Partial<ProductInput>) {
    const updated = await this.prisma.tenantTx((tx) =>
      tx.product.update({ where: { id }, data: input }),
    );
    this.audit.log({ action: 'product.update', entity: 'Product', entityId: id });
    return updated;
  }

  async archive(id: string) {
    await this.prisma.tenantTx((tx) =>
      tx.product.update({ where: { id }, data: { archived: true } }),
    );
    this.audit.log({ action: 'product.archive', entity: 'Product', entityId: id });
  }

  async listCategories(): Promise<string[]> {
    const rows = await this.prisma.tenantTx((tx) =>
      tx.product.findMany({
        where: { archived: false, category: { not: null } },
        distinct: ['category'],
        select: { category: true },
        orderBy: { category: 'asc' },
      }),
    );
    return rows.map((r) => r.category!).filter(Boolean);
  }

  /** Bulk-import via CSV. Caller supplies parsed rows; we validate + insert in one tx. */
  async importMany(orgId: string, rows: ProductInput[]) {
    let created = 0;
    let updated = 0;
    await this.prisma.tenantTx(async (tx) => {
      for (const r of rows) {
        if (r.sku) {
          const existing = await tx.product.findFirst({
            where: { orgId, sku: r.sku },
          });
          if (existing) {
            await tx.product.update({ where: { id: existing.id }, data: r });
            updated += 1;
            continue;
          }
        }
        await tx.product.create({ data: { orgId, ...r } });
        created += 1;
      }
    });
    this.audit.log({
      action: 'product.bulk_import',
      entity: 'Product',
      entityId: 'bulk',
      diff: { created, updated, total: rows.length },
    });
    return { created, updated, total: rows.length };
  }
}
