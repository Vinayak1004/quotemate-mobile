import { Injectable, Logger } from '@nestjs/common';
import { aiQuotationDraft, type AiQuotationDraft } from '@quotemate/shared-schemas';
import { PrismaService } from '../../prisma/prisma.service';
import { OpenAiService } from './openai.service';
import { AiCreditsService } from './ai-credits.service';
import {
  QUOTATION_DRAFT_SCHEMA,
  PRODUCT_SUGGESTIONS_SCHEMA,
  AUTOFILL_CLIENT_SCHEMA,
  AUTOFILL_PRODUCT_SCHEMA,
} from './ai.schemas';

interface GenerateQuotationArgs {
  prompt: string;
  clientId?: string;
  currency?: string;
  language?: string;
}

interface GenerateQuotationResult {
  draft: AiQuotationDraft;
  resolvedClientId: string | null;
  usage: { tokensIn: number; tokensOut: number; costCents: number };
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly openai: OpenAiService,
    private readonly credits: AiCreditsService,
  ) {}

  // ─── Quotation generation ────────────────────────────────
  async generateQuotation(
    orgId: string,
    userId: string,
    args: GenerateQuotationArgs,
  ): Promise<GenerateQuotationResult> {
    await this.credits.assertCanSpend(orgId);

    // Build context: org currency + a handful of catalog products to anchor pricing.
    const [org, products] = await Promise.all([
      this.prisma.organization.findUnique({ where: { id: orgId } }),
      this.prisma.tenantTx((tx) =>
        tx.product.findMany({
          where: { archived: false },
          select: { name: true, unitPrice: true, currency: true, taxRate: { select: { rate: true } } },
          take: 50,
          orderBy: { updatedAt: 'desc' },
        }),
      ),
    ]);

    const currency = args.currency ?? org?.currency ?? 'USD';
    const catalog = products
      .map((p) => `• ${p.name} — ${p.unitPrice} ${p.currency}${p.taxRate ? ` (tax ${p.taxRate.rate}%)` : ''}`)
      .join('\n');

    const system = [
      'You are a billing assistant that converts natural-language requests into a structured quotation draft.',
      'Always respond using the QuotationDraft JSON schema. Never include markdown, prose, or comments outside the JSON.',
      `Default currency for this organisation: ${currency}.`,
      `Respond in the language: ${args.language ?? 'en'}.`,
      'When the user mentions a product that matches the catalogue below, prefer the catalogue price/tax.',
      catalog ? `Catalogue (subset):\n${catalog}` : 'Catalogue is empty — invent reasonable prices.',
      'For warranty/SLA clauses, place them in termsConditions, not as a line item, unless they have a price.',
      'Default validityDays = 30 unless the prompt suggests otherwise.',
    ].join('\n\n');

    const call = await this.openai.structured<AiQuotationDraft>({
      system,
      user: args.prompt,
      schema: QUOTATION_DRAFT_SCHEMA,
      temperature: 0.2,
    });

    // Runtime validation against the canonical Zod schema (belt + braces).
    const parsed = aiQuotationDraft.safeParse(call.data);
    if (!parsed.success) {
      this.logger.warn(`AI returned malformed quotation: ${parsed.error.message}`);
      throw new Error('AI_INVALID_DRAFT');
    }

    // Resolve client: prefer explicit arg, else fuzzy match by name.
    let resolvedClientId: string | null = args.clientId ?? null;
    if (!resolvedClientId && parsed.data.clientHint?.name) {
      const hint = parsed.data.clientHint.name;
      const match = await this.prisma.tenantTx((tx) =>
        tx.client.findFirst({
          where: {
            archived: false,
            OR: [
              { name: { equals: hint, mode: 'insensitive' } },
              { name: { contains: hint, mode: 'insensitive' } },
              { displayName: { contains: hint, mode: 'insensitive' } },
            ],
          },
          select: { id: true },
        }),
      );
      resolvedClientId = match?.id ?? null;
    }

    const costCents = this.openai.estimateCostCents(call);
    await this.credits.record({
      orgId,
      userId,
      feature: 'QUOTATION_FROM_PROMPT',
      model: call.model,
      tokensIn: call.tokensIn,
      tokensOut: call.tokensOut,
      costCents,
      latencyMs: call.latencyMs,
      meta: { promptLength: args.prompt.length, resolvedClientId },
    });

    return {
      draft: parsed.data,
      resolvedClientId,
      usage: { tokensIn: call.tokensIn, tokensOut: call.tokensOut, costCents },
    };
  }

  // ─── Product suggestions ─────────────────────────────────
  async suggestProducts(orgId: string, userId: string, query: string, limit = 5) {
    await this.credits.assertCanSpend(orgId);

    const products = await this.prisma.tenantTx((tx) =>
      tx.product.findMany({
        where: { archived: false },
        select: { id: true, name: true, unitPrice: true, currency: true, category: true },
        take: 200,
      }),
    );

    if (products.length === 0) {
      return { suggestions: [], usage: { tokensIn: 0, tokensOut: 0, costCents: 0 } };
    }

    const catalogue = products
      .map((p) => `${p.id}|${p.name}|${p.unitPrice} ${p.currency}${p.category ? `|${p.category}` : ''}`)
      .join('\n');

    const system =
      'You match user shopping queries against a product catalogue. Return up to N suggestions ' +
      'with the productId of the catalogue row when confident, or null if you are inventing a ' +
      "new item. Quantity is the user's intent (default 1 if unspecified).";

    const call = await this.openai.structured<{
      suggestions: Array<{ productId: string | null; name: string; quantity: number; reason: string | null }>;
    }>({
      system,
      user: `Catalogue (id|name|price|category):\n${catalogue}\n\nQuery: ${query}\nLimit: ${limit}`,
      schema: PRODUCT_SUGGESTIONS_SCHEMA,
      temperature: 0.1,
    });

    const costCents = this.openai.estimateCostCents(call);
    await this.credits.record({
      orgId,
      userId,
      feature: 'SUGGEST_PRODUCT',
      model: call.model,
      tokensIn: call.tokensIn,
      tokensOut: call.tokensOut,
      costCents,
      latencyMs: call.latencyMs,
      meta: { query, count: call.data.suggestions.length },
    });

    return {
      suggestions: call.data.suggestions.slice(0, limit),
      usage: { tokensIn: call.tokensIn, tokensOut: call.tokensOut, costCents },
    };
  }

  // ─── Autofill ────────────────────────────────────────────
  async autofill(orgId: string, userId: string, kind: 'CLIENT' | 'PRODUCT', text: string) {
    await this.credits.assertCanSpend(orgId);

    const schema = kind === 'CLIENT' ? AUTOFILL_CLIENT_SCHEMA : AUTOFILL_PRODUCT_SCHEMA;
    const system =
      kind === 'CLIENT'
        ? 'Extract client/customer details from the provided text. Use null for any field that is not clearly present.'
        : 'Extract a product definition from the provided text. Use null for any field not clearly present. Unit price must be a decimal string (e.g. "199.95") or null.';

    const call = await this.openai.structured<Record<string, unknown>>({
      system,
      user: text,
      schema,
      temperature: 0.0,
    });

    const costCents = this.openai.estimateCostCents(call);
    await this.credits.record({
      orgId,
      userId,
      feature: 'AUTOFILL',
      model: call.model,
      tokensIn: call.tokensIn,
      tokensOut: call.tokensOut,
      costCents,
      latencyMs: call.latencyMs,
      meta: { kind, length: text.length },
    });

    return {
      kind,
      data: call.data,
      usage: { tokensIn: call.tokensIn, tokensOut: call.tokensOut, costCents },
    };
  }

  // ─── Usage snapshot ──────────────────────────────────────
  usage(orgId: string) {
    return this.credits.snapshot(orgId);
  }
}
