import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

export async function createTestApp(): Promise<{
  app: INestApplication;
  prisma: PrismaService;
}> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  app.use(cookieParser());
  app.setGlobalPrefix('v1');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.init();
  return { app, prisma: app.get(PrismaService) };
}

export async function resetDb(prisma: PrismaService) {
  // Order matters because of FKs; truncate cascades handle it cleanly.
  const tables = [
    'AuditLog',
    'AiUsage',
    'GeneratedDocument',
    'DocumentTemplate',
    'Payment',
    'InvoiceEvent',
    'InvoiceItem',
    'Invoice',
    'QuotationEvent',
    'QuotationItem',
    'Quotation',
    'NumberSequence',
    'Product',
    'TaxRate',
    'Client',
    'BankAccount',
    'BusinessProfile',
    'Invitation',
    'Membership',
    'Subscription',
    'Organization',
    'RefreshToken',
    'PasswordReset',
    'EmailVerification',
    'User',
  ];
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t}"`).join(', ')} CASCADE`);
  // Plan rows survive: re-seed minimally.
  await prisma.plan.upsert({
    where: { id: 'free' },
    update: {},
    create: { id: 'free', name: 'Free', priceMonthly: 0, priceYearly: 0, features: {} },
  });
}
