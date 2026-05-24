import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { createTestApp, resetDb } from './helpers';
import type { PrismaService } from '../src/prisma/prisma.service';
import { OpenAiService } from '../src/modules/ai/openai.service';

/**
 * AI module — happy paths + credit enforcement.
 *
 * We don't want the test suite to call the real OpenAI API, so we override
 * the OpenAiService bean with an in-memory stub that returns deterministic
 * fixtures. This keeps the rest of the stack (controller, credits, usage
 * persistence) under real test coverage.
 */
describe('AI module (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let token: string;
  let orgId: string;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    // Replace the OpenAI client with a stub that returns a canned draft.
    const openai = app.get(OpenAiService);
    const original = openai.structured.bind(openai);
    void original;
    Object.assign(openai, {
      structured: async (args: { schema: { name: string } }) => {
        if (args.schema.name === 'QuotationDraft') {
          return {
            data: {
              clientHint: { name: 'Acme Corp', email: null },
              currency: 'USD',
              notes: 'Thanks for your business.',
              termsConditions: '2-year manufacturer warranty included.',
              validityDays: 30,
              items: [
                {
                  name: 'ThinkPad X1 Carbon',
                  description: '14" laptop',
                  quantity: 15,
                  unitPrice: 1899,
                  discountPct: 0,
                  taxRatePct: 18,
                },
              ],
            },
            tokensIn: 120,
            tokensOut: 220,
            model: 'gpt-4o-mini',
            latencyMs: 510,
            rawCompletionId: 'cmpl_test',
          };
        }
        if (args.schema.name === 'ProductSuggestions') {
          return {
            data: { suggestions: [{ productId: null, name: 'New SKU', quantity: 2, reason: 'inferred' }] },
            tokensIn: 30,
            tokensOut: 50,
            model: 'gpt-4o-mini',
            latencyMs: 200,
            rawCompletionId: null,
          };
        }
        return {
          data: { name: 'John Doe', email: 'john@doe.example' },
          tokensIn: 20,
          tokensOut: 30,
          model: 'gpt-4o-mini',
          latencyMs: 150,
          rawCompletionId: null,
        };
      },
      estimateCostCents: () => 1,
    });
  });

  afterAll(() => app.close());

  beforeEach(async () => {
    await resetDb(prisma);
    const signup = await request(app.getHttpServer())
      .post('/v1/auth/signup')
      .send({
        fullName: 'AI Tester',
        email: 'ai@example.com',
        password: 'Sup3rSecret!',
        organizationName: 'AI Test Co',
        country: 'US',
        currency: 'USD',
      });
    token = signup.body.accessToken;
    orgId = signup.body.orgs[0].id;
  });

  const auth = (req: request.Test) =>
    req.set('Authorization', `Bearer ${token}`).set('X-Org-Id', orgId);

  it('generates a quotation draft and records usage', async () => {
    const res = await auth(
      request(app.getHttpServer()).post('/v1/ai/quotations/generate').send({
        prompt: '15 ThinkPad X1 with 2yr warranty and 18% GST',
      }),
    );
    expect(res.status).toBe(201);
    expect(res.body.draft.items[0].name).toMatch(/ThinkPad/);
    expect(res.body.draft.currency).toBe('USD');
    expect(res.body.draft.items[0].quantity).toBe(15);

    const usageRows = await prisma.aiUsage.findMany({ where: { orgId } });
    expect(usageRows).toHaveLength(1);
    expect(usageRows[0].feature).toBe('QUOTATION_FROM_PROMPT');
    expect(usageRows[0].tokensIn).toBe(120);
  });

  it('rejects when monthly cap is exhausted', async () => {
    // Free plan default cap is 10. Pre-fill 10 fake usage rows.
    const owner = await prisma.user.findFirst({ where: { email: 'ai@example.com' } });
    await prisma.aiUsage.createMany({
      data: Array.from({ length: 10 }, () => ({
        orgId,
        userId: owner!.id,
        feature: 'QUOTATION_FROM_PROMPT',
        model: 'gpt-4o-mini',
        tokensIn: 0,
        tokensOut: 0,
        costCents: 0,
        latencyMs: 0,
      })),
    });

    const blocked = await auth(
      request(app.getHttpServer()).post('/v1/ai/quotations/generate').send({ prompt: 'one more please' }),
    );
    expect(blocked.status).toBe(403);
    const code = blocked.body.errors?.code ?? blocked.body.code;
    expect(code).toBe('INSUFFICIENT_AI_CREDITS');
  });

  it('exposes a usage snapshot', async () => {
    const snap = await auth(request(app.getHttpServer()).get('/v1/ai/usage'));
    expect(snap.status).toBe(200);
    expect(snap.body).toMatchObject({ used: 0 });
  });
});
