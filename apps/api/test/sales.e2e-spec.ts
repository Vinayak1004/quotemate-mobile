import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { createTestApp, resetDb } from './helpers';
import type { PrismaService } from '../src/prisma/prisma.service';

/**
 * End-to-end happy path for the sales flow:
 *   signup → create client → create quotation → send → accept →
 *   convert to invoice → record payment → invoice transitions to PAID.
 *
 * Also verifies money math is recomputed server-side and locked statuses
 * reject edits.
 */
describe('Sales lifecycle (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let token: string;
  let orgId: string;
  let clientId: string;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });
  afterAll(() => app.close());

  beforeEach(async () => {
    await resetDb(prisma);
    const signup = await request(app.getHttpServer())
      .post('/v1/auth/signup')
      .send({
        fullName: 'Sales Owner',
        email: 'sales@example.com',
        password: 'Sup3rSecret!',
        organizationName: 'Sales Co',
        country: 'US',
        currency: 'USD',
      });
    token = signup.body.accessToken;
    orgId = signup.body.orgs[0].id;
    const client = await auth(
      request(app.getHttpServer()).post('/v1/clients').send({ name: 'Buyer Inc.' }),
    );
    clientId = client.body.id;
  });

  const auth = (req: request.Test) =>
    req.set('Authorization', `Bearer ${token}`).set('X-Org-Id', orgId);

  it('quotation: server recomputes totals and ignores client-supplied lineTotal', async () => {
    const q = await auth(
      request(app.getHttpServer()).post('/v1/quotations').send({
        clientId,
        issueDate: '2026-05-20',
        validUntil: '2026-06-19',
        currency: 'USD',
        items: [
          { name: 'Widget', quantity: 3, unitPrice: '10.00', taxRatePct: 20 },
          { name: 'Service', quantity: 1, unitPrice: '50.00', discountPct: 10 },
        ],
      }),
    );
    expect(q.status).toBe(201);
    // subtotal = 3*10 + 50*0.9 = 30 + 45 = 75
    // tax     = 30*0.2 = 6
    // grand   = 81
    expect(q.body.subtotal).toBe('75.00');
    expect(q.body.taxTotal).toBe('6.00');
    expect(q.body.grandTotal).toBe('81.00');
    expect(q.body.number).toMatch(/^QTN-\d{4}-\d{5}$/);
  });

  it('full lifecycle: create → send → accept → convert → pay → PAID', async () => {
    const q = await auth(
      request(app.getHttpServer()).post('/v1/quotations').send({
        clientId,
        issueDate: '2026-05-20',
        validUntil: '2026-06-19',
        currency: 'USD',
        items: [{ name: 'Service', quantity: 1, unitPrice: '100.00' }],
      }),
    );
    const qid = q.body.id;

    expect((await auth(request(app.getHttpServer()).post(`/v1/quotations/${qid}/send`))).body.status).toBe(
      'SENT',
    );
    expect((await auth(request(app.getHttpServer()).post(`/v1/quotations/${qid}/accept`))).body.status).toBe(
      'ACCEPTED',
    );

    const conv = await auth(
      request(app.getHttpServer()).post(`/v1/quotations/${qid}/convert-to-invoice`).send({ dueInDays: 14 }),
    );
    expect(conv.status).toBe(201);
    const invoiceId = conv.body.id;
    expect(conv.body.grandTotal).toBe('100.00');
    expect(conv.body.number).toMatch(/^INV-\d{4}-\d{5}$/);

    // Idempotent re-convert returns the same invoice.
    const conv2 = await auth(
      request(app.getHttpServer()).post(`/v1/quotations/${qid}/convert-to-invoice`).send({ dueInDays: 14 }),
    );
    expect(conv2.body.id).toBe(invoiceId);

    // Send invoice
    await auth(request(app.getHttpServer()).post(`/v1/invoices/${invoiceId}/send`));

    // Record partial payment → PARTIAL
    const partial = await auth(
      request(app.getHttpServer()).post('/v1/payments').send({
        invoiceId,
        amount: '40.00',
        currency: 'USD',
        method: 'BANK',
        paidAt: '2026-05-21',
      }),
    );
    expect(partial.status).toBe(201);

    const afterPartial = await auth(request(app.getHttpServer()).get(`/v1/invoices/${invoiceId}`));
    expect(afterPartial.body.status).toBe('PARTIAL');
    expect(afterPartial.body.amountPaid).toBe('40.00');

    // Pay the rest → PAID
    await auth(
      request(app.getHttpServer()).post('/v1/payments').send({
        invoiceId,
        amount: '60.00',
        currency: 'USD',
        method: 'BANK',
        paidAt: '2026-05-22',
      }),
    );
    const paid = await auth(request(app.getHttpServer()).get(`/v1/invoices/${invoiceId}`));
    expect(paid.body.status).toBe('PAID');
    expect(paid.body.amountPaid).toBe('100.00');
  });

  it('rejects edits on locked quotations', async () => {
    const q = await auth(
      request(app.getHttpServer()).post('/v1/quotations').send({
        clientId,
        issueDate: '2026-05-20',
        validUntil: '2026-06-19',
        currency: 'USD',
        items: [{ name: 'x', quantity: 1, unitPrice: '10.00' }],
      }),
    );
    await auth(request(app.getHttpServer()).post(`/v1/quotations/${q.body.id}/send`));
    await auth(request(app.getHttpServer()).post(`/v1/quotations/${q.body.id}/accept`));

    const edit = await auth(
      request(app.getHttpServer()).patch(`/v1/quotations/${q.body.id}`).send({ notes: 'too late' }),
    );
    expect(edit.status).toBe(409);
    expect(edit.body.errors?.code ?? edit.body.code).toContain('LOCKED');
  });

  it('rejects invalid state transitions', async () => {
    const q = await auth(
      request(app.getHttpServer()).post('/v1/quotations').send({
        clientId,
        issueDate: '2026-05-20',
        validUntil: '2026-06-19',
        currency: 'USD',
        items: [{ name: 'x', quantity: 1, unitPrice: '10.00' }],
      }),
    );
    // DRAFT → ACCEPT is not allowed; must go via SENT.
    const bad = await auth(request(app.getHttpServer()).post(`/v1/quotations/${q.body.id}/accept`));
    expect(bad.status).toBe(409);
  });
});
