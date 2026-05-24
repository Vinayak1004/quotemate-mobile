import { PrismaClient, Role, MembershipStatus } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

/**
 * Run a callback within a tenant-bound transaction. Required for inserts
 * into RLS-protected tables (BusinessProfile, NumberSequence, Membership,
 * TaxRate, Client, Product, Invoice, Quotation, …).
 */
async function withOrg<T>(orgId: string, fn: (tx: typeof prisma) => Promise<T>): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(`SET LOCAL app.org_id = '${orgId}'`);
    return fn(tx as unknown as typeof prisma);
  });
}

async function main() {
  // ─── Plans (no RLS) ────────────────────────────────────
  await prisma.plan.upsert({
    where: { id: 'free' },
    update: {},
    create: {
      id: 'free',
      name: 'Free',
      priceMonthly: 0,
      priceYearly: 0,
      sortOrder: 0,
      features: {
        maxUsers: 1,
        maxClients: 10,
        maxProducts: 20,
        aiCreditsMonthly: 10,
        customBranding: false,
        customTemplates: false,
      },
    },
  });
  await prisma.plan.upsert({
    where: { id: 'pro' },
    update: {},
    create: {
      id: 'pro',
      name: 'Pro',
      priceMonthly: 1900,
      priceYearly: 19000,
      sortOrder: 1,
      features: {
        maxUsers: 5,
        maxClients: 500,
        maxProducts: 1000,
        aiCreditsMonthly: 500,
        customBranding: true,
        customTemplates: true,
      },
    },
  });
  await prisma.plan.upsert({
    where: { id: 'business' },
    update: {},
    create: {
      id: 'business',
      name: 'Business',
      priceMonthly: 4900,
      priceYearly: 49000,
      sortOrder: 2,
      features: {
        maxUsers: 25,
        maxClients: -1,
        maxProducts: -1,
        aiCreditsMonthly: 5000,
        customBranding: true,
        customTemplates: true,
        prioritySupport: true,
      },
    },
  });

  // ─── Demo user (no RLS) ────────────────────────────────
  const passwordHash = await argon2.hash('Demo1234!');
  const user = await prisma.user.upsert({
    where: { email: 'demo@quotemate.app' },
    update: {},
    create: {
      email: 'demo@quotemate.app',
      passwordHash,
      fullName: 'Demo Owner',
      emailVerifiedAt: new Date(),
    },
  });

  // ─── Org (Organization itself isn't RLS-protected) ─────
  const existing = await prisma.organization.findUnique({ where: { slug: 'demo' } });
  const org =
    existing ??
    (await prisma.organization.create({
      data: {
        slug: 'demo',
        name: 'Demo Co.',
        country: 'US',
        currency: 'USD',
        timezone: 'America/New_York',
      },
    }));

  // ─── Subscription (no RLS) ─────────────────────────────
  await prisma.subscription.upsert({
    where: { orgId: org.id },
    update: {},
    create: {
      orgId: org.id,
      planId: 'free',
      status: 'TRIALING',
      currentPeriodEnd: new Date(Date.now() + 14 * 86_400_000),
      trialEndsAt: new Date(Date.now() + 14 * 86_400_000),
    },
  });

  // ─── RLS-bound inserts ─────────────────────────────────
  await withOrg(org.id, async (tx) => {
    await tx.membership.upsert({
      where: { userId_orgId: { userId: user.id, orgId: org.id } },
      update: {},
      create: {
        userId: user.id,
        orgId: org.id,
        role: Role.OWNER,
        status: MembershipStatus.ACTIVE,
      },
    });

    await tx.businessProfile.upsert({
      where: { orgId: org.id },
      update: {},
      create: {
        orgId: org.id,
        legalName: 'Demo Co. LLC',
        email: 'billing@demo.example',
        country: 'US',
      },
    });

    const seqs = await tx.numberSequence.findMany({ where: { orgId: org.id } });
    if (!seqs.some((s) => s.kind === 'QUOTATION')) {
      await tx.numberSequence.create({
        data: { orgId: org.id, kind: 'QUOTATION', prefix: 'QTN-', pattern: '{prefix}{yyyy}-{seq:5}' },
      });
    }
    if (!seqs.some((s) => s.kind === 'INVOICE')) {
      await tx.numberSequence.create({
        data: { orgId: org.id, kind: 'INVOICE', prefix: 'INV-', pattern: '{prefix}{yyyy}-{seq:5}' },
      });
    }

    const taxes = await tx.taxRate.findMany({ where: { orgId: org.id } });
    if (taxes.length === 0) {
      await tx.taxRate.create({
        data: { orgId: org.id, name: 'VAT 20%', rate: '20.000' },
      });
    }
  });

  console.log('✓ Seed complete');
  console.log('  Login:    demo@quotemate.app / Demo1234!');
  console.log('  Org slug: demo');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
