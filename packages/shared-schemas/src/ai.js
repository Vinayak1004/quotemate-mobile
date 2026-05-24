"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.aiQuotationDraft = exports.aiAutofillDto = exports.aiProductSuggestionDto = exports.aiGenerateQuotationDto = void 0;
const zod_1 = require("zod");
exports.aiGenerateQuotationDto = zod_1.z.object({
    prompt: zod_1.z.string().min(10).max(2000),
    clientId: zod_1.z.string().uuid().optional(),
    currency: zod_1.z.string().length(3).optional(),
    language: zod_1.z.string().min(2).max(8).default('en'),
});
exports.aiProductSuggestionDto = zod_1.z.object({
    query: zod_1.z.string().min(2).max(200),
    limit: zod_1.z.number().int().min(1).max(10).default(5),
});
exports.aiAutofillDto = zod_1.z.object({
    kind: zod_1.z.enum(['CLIENT', 'PRODUCT']),
    text: zod_1.z.string().min(5).max(2000),
});
/**
 * Structured response the AI must return for quotation generation,
 * validated before persisting.
 */
exports.aiQuotationDraft = zod_1.z.object({
    clientHint: zod_1.z
        .object({ name: zod_1.z.string().nullable().optional(), email: zod_1.z.string().nullable().optional() })
        .nullable()
        .optional(),
    currency: zod_1.z.string().length(3),
    notes: zod_1.z.string().nullable().optional(),
    termsConditions: zod_1.z.string().nullable().optional(),
    validityDays: zod_1.z.number().int().min(1).max(365).default(30),
    items: zod_1.z
        .array(zod_1.z.object({
        name: zod_1.z.string().min(1),
        description: zod_1.z.string().nullable().optional(),
        quantity: zod_1.z.number().positive(),
        unitPrice: zod_1.z.number().nonnegative(),
        discountPct: zod_1.z.number().min(0).max(100).default(0),
        taxRatePct: zod_1.z.number().min(0).max(100).default(0),
    }))
        .min(1),
});
