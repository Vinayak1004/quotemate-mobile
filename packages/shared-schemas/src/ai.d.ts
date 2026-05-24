import { z } from 'zod';
export declare const aiGenerateQuotationDto: z.ZodObject<{
    prompt: z.ZodString;
    clientId: z.ZodOptional<z.ZodString>;
    currency: z.ZodOptional<z.ZodString>;
    language: z.ZodDefault<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    prompt?: string;
    clientId?: string;
    currency?: string;
    language?: string;
}, {
    prompt?: string;
    clientId?: string;
    currency?: string;
    language?: string;
}>;
export type AiGenerateQuotationDto = z.infer<typeof aiGenerateQuotationDto>;
export declare const aiProductSuggestionDto: z.ZodObject<{
    query: z.ZodString;
    limit: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    query?: string;
    limit?: number;
}, {
    query?: string;
    limit?: number;
}>;
export declare const aiAutofillDto: z.ZodObject<{
    kind: z.ZodEnum<["CLIENT", "PRODUCT"]>;
    text: z.ZodString;
}, "strip", z.ZodTypeAny, {
    kind?: "CLIENT" | "PRODUCT";
    text?: string;
}, {
    kind?: "CLIENT" | "PRODUCT";
    text?: string;
}>;
/**
 * Structured response the AI must return for quotation generation,
 * validated before persisting.
 */
export declare const aiQuotationDraft: z.ZodObject<{
    clientHint: z.ZodOptional<z.ZodNullable<z.ZodObject<{
        name: z.ZodOptional<z.ZodNullable<z.ZodString>>;
        email: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    }, "strip", z.ZodTypeAny, {
        name?: string;
        email?: string;
    }, {
        name?: string;
        email?: string;
    }>>>;
    currency: z.ZodString;
    notes: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    termsConditions: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    validityDays: z.ZodDefault<z.ZodNumber>;
    items: z.ZodArray<z.ZodObject<{
        name: z.ZodString;
        description: z.ZodOptional<z.ZodNullable<z.ZodString>>;
        quantity: z.ZodNumber;
        unitPrice: z.ZodNumber;
        discountPct: z.ZodDefault<z.ZodNumber>;
        taxRatePct: z.ZodDefault<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        name?: string;
        description?: string;
        quantity?: number;
        unitPrice?: number;
        discountPct?: number;
        taxRatePct?: number;
    }, {
        name?: string;
        description?: string;
        quantity?: number;
        unitPrice?: number;
        discountPct?: number;
        taxRatePct?: number;
    }>, "many">;
}, "strip", z.ZodTypeAny, {
    currency?: string;
    clientHint?: {
        name?: string;
        email?: string;
    };
    notes?: string;
    termsConditions?: string;
    validityDays?: number;
    items?: {
        name?: string;
        description?: string;
        quantity?: number;
        unitPrice?: number;
        discountPct?: number;
        taxRatePct?: number;
    }[];
}, {
    currency?: string;
    clientHint?: {
        name?: string;
        email?: string;
    };
    notes?: string;
    termsConditions?: string;
    validityDays?: number;
    items?: {
        name?: string;
        description?: string;
        quantity?: number;
        unitPrice?: number;
        discountPct?: number;
        taxRatePct?: number;
    }[];
}>;
export type AiQuotationDraft = z.infer<typeof aiQuotationDraft>;
