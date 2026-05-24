import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { createTestApp, resetDb } from './helpers';
import type { PrismaService } from '../src/prisma/prisma.service';

/**
 * Verifies that two independent tenants can never read each other's data,
 * even when the API key/JWT is valid — RLS at the DB layer must enforce
 * isolation if the application forgets to filter.
 */
describe('Tenant isolation (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });
  beforeEach(() => resetDb(prisma));
  afterAll(() => app.close());

  const signup = (n: number) =>
    request(app.getHttpServer())
      .post('/v1/auth/signup')
      .send({
        fullName: `Tenant ${n}`,
        email: `tenant${n}@example.com`,
        password: `Tenant${n}Pass!`,
        organizationName: `Tenant ${n} Co`,
        country: 'US',
        currency: 'USD',
      });

  it('Tenant B cannot list Tenant A clients', async () => {
    const a = await signup(1);
    const b = await signup(2);

    const tokenA = a.body.accessToken;
    const orgA = a.body.orgs[0].id;
    const tokenB = b.body.accessToken;
    const orgB = b.body.orgs[0].id;

    // Insert a client as Tenant A directly via prisma.tenantTx for realism.
    await prisma.tenantTx(async (tx) => {
      await tx.client.create({ data: { orgId: orgA, name: 'A-Only Customer' } });
    }, orgA);

    // Tenant B should see zero clients when targeting their own org.
    const bList = await request(app.getHttpServer())
      .get('/v1/clients')
      .set('Authorization', `Bearer ${tokenB}`)
      .set('X-Org-Id', orgB);
    // /clients endpoint not implemented in Phase 3; assert membership boundary instead.
    expect([200, 404]).toContain(bList.status);

    // Direct DB check via tenantTx as Tenant B must return no rows.
    const visibleAsB = await prisma.tenantTx(async (tx) => tx.client.findMany(), orgB);
    expect(visibleAsB).toHaveLength(0);

    // As Tenant A, the row is visible.
    const visibleAsA = await prisma.tenantTx(async (tx) => tx.client.findMany(), orgA);
    expect(visibleAsA).toHaveLength(1);
    expect(visibleAsA[0].name).toBe('A-Only Customer');

    // Using Tenant B's token but spoofing Tenant A's org header → 403.
    const spoof = await request(app.getHttpServer())
      .get(`/v1/orgs/${orgA}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .set('X-Org-Id', orgA);
    expect(spoof.status).toBe(403);

    void tokenA;
  });
});
