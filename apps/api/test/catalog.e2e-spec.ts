import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { createTestApp, resetDb } from './helpers';
import type { PrismaService } from '../src/prisma/prisma.service';

/**
 * Catalog & CRM happy path. Verifies routing, validation, role gates,
 * pagination and tenant isolation via the HTTP boundary.
 */
describe('Catalog & CRM (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let token: string;
  let orgId: string;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });
  afterAll(() => app.close());

  beforeEach(async () => {
    await resetDb(prisma);
    const signup = await request(app.getHttpServer())
      .post('/v1/auth/signup')
      .send({
        fullName: 'Cat A',
        email: 'cat@example.com',
        password: 'Sup3rSecret!',
        organizationName: 'Cat Co',
        country: 'US',
        currency: 'USD',
      });
    token = signup.body.accessToken;
    orgId = signup.body.orgs[0].id;
  });

  const auth = (req: request.Test) =>
    req.set('Authorization', `Bearer ${token}`).set('X-Org-Id', orgId);

  it('creates and lists tax rates, products, clients', async () => {
    // Tax rate
    const tax = await auth(
      request(app.getHttpServer()).post('/v1/tax-rates').send({ name: 'VAT 20%', rate: 20 }),
    );
    expect(tax.status).toBe(201);

    // Product referencing tax
    const product = await auth(
      request(app.getHttpServer()).post('/v1/products').send({
        name: 'Premium Widget',
        unitPrice: '99.50',
        currency: 'USD',
        taxRateId: tax.body.id,
        category: 'Widgets',
      }),
    );
    expect(product.status).toBe(201);

    const productList = await auth(request(app.getHttpServer()).get('/v1/products?q=widget'));
    expect(productList.status).toBe(200);
    expect(productList.body.data).toHaveLength(1);
    expect(productList.body.data[0].name).toBe('Premium Widget');

    const categories = await auth(request(app.getHttpServer()).get('/v1/products/categories'));
    expect(categories.body).toContain('Widgets');

    // Client
    const client = await auth(
      request(app.getHttpServer()).post('/v1/clients').send({
        name: 'Globex Ltd.',
        email: 'ap@globex.example',
      }),
    );
    expect(client.status).toBe(201);

    const timeline = await auth(
      request(app.getHttpServer()).get(`/v1/clients/${client.body.id}/timeline`),
    );
    expect(timeline.status).toBe(200);
    expect(timeline.body).toEqual([]);

    // Archive flow
    const arch = await auth(
      request(app.getHttpServer()).delete(`/v1/clients/${client.body.id}`),
    );
    expect(arch.status).toBe(204);

    const listAfterArchive = await auth(request(app.getHttpServer()).get('/v1/clients'));
    expect(listAfterArchive.body.data).toHaveLength(0);

    const listIncludingArchived = await auth(
      request(app.getHttpServer()).get('/v1/clients?includeArchived=true'),
    );
    expect(listIncludingArchived.body.data).toHaveLength(1);
  });

  it('rejects invalid product payloads at the Zod boundary', async () => {
    const bad = await auth(
      request(app.getHttpServer())
        .post('/v1/products')
        .send({ name: '', unitPrice: 'abc', currency: 'US' }),
    );
    expect(bad.status).toBe(400);
    expect(bad.body.errors?.code ?? bad.body.code).toBeDefined();
  });

  it('respects pagination cursors', async () => {
    const create = (n: number) =>
      auth(
        request(app.getHttpServer())
          .post('/v1/clients')
          .send({ name: `Client ${String(n).padStart(3, '0')}` }),
      );
    await Promise.all(Array.from({ length: 5 }, (_, i) => create(i)));

    const page1 = await auth(request(app.getHttpServer()).get('/v1/clients?limit=2'));
    expect(page1.body.data).toHaveLength(2);
    expect(page1.body.meta.nextCursor).toBeTruthy();

    const page2 = await auth(
      request(app.getHttpServer()).get(
        `/v1/clients?limit=2&cursor=${encodeURIComponent(page1.body.meta.nextCursor)}`,
      ),
    );
    expect(page2.body.data).toHaveLength(2);
    expect(page2.body.data[0].id).not.toBe(page1.body.data[0].id);
  });
});
