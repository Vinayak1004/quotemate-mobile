import { z } from 'zod';

export const aiGenerateQuotationDto = z.object({
  prompt: z.string().min(10).max(2000),
  clientId: z.string().uuid().optional(),
  currency: z.string().length(3).optional(),
  language: z.string().min(2).max(8).default('en'),
});
export type AiGenerateQuotationDto = z.infer<typeof aiGenerateQuotationDto>;

export const aiProductSuggestionDto = z.object({
  query: z.string().min(2).max(200),
  limit: z.number().int().min(1).max(10).default(5),
});

export const aiAutofillDto = z.object({
  kind: z.enum(['CLIENT', 'PRODUCT']),
  text: z.string().min(5).max(2000),
});

/**
 * Structured response the AI must return for quotation generation,
 * validated before persisting.
 */
export const aiQuotationDraft = z.object({
  clientHint: z
    .object({ name: z.string().nullable().optional(), email: z.string().nullable().optional() })
    .nullable()
    .optional(),
  currency: z.string().length(3),
  notes: z.string().nullable().optional(),
  termsConditions: z.string().nullable().optional(),
  validityDays: z.number().int().min(1).max(365).default(30),
  items: z
    .array(
      z.object({
        name: z.string().min(1),
        description: z.string().nullable().optional(),
        quantity: z.number().positive(),
        unitPrice: z.number().nonnegative(),
        discountPct: z.number().min(0).max(100).default(0),
        taxRatePct: z.number().min(0).max(100).default(0),
      }),
    )
    .min(1),
});
export type AiQuotationDraft = z.infer<typeof aiQuotationDraft>;
