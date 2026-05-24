import { z } from 'zod';
export declare const quotationStatus: z.ZodEnum<["DRAFT", "SENT", "VIEWED", "ACCEPTED", "REJECTED", "EXPIRED", "CONVERTED"]>;
export type QuotationStatus = z.infer<typeof quotationStatus>;
export declare const quotationItemDto: z.ZodObject<{
    productId: z.ZodOptional<z.ZodString>;
    name: z.ZodString;
    description: z.ZodOptional<z.ZodString>;
    quantity: z.ZodNumber;
    unitPrice: z.ZodString;
    discountPct: z.ZodDefault<z.ZodNumber>;
    taxRatePct: z.ZodDefault<z.ZodNumber>;
    position: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    name: string;
    unitPrice: string;
    quantity: number;
    discountPct: number;
    taxRatePct: number;
    description?: string | undefined;
    productId?: string | undefined;
    position?: number | undefined;
}, {
    name: string;
    unitPrice: string;
    quantity: number;
    description?: string | undefined;
    productId?: string | undefined;
    discountPct?: number | undefined;
    taxRatePct?: number | undefined;
    position?: number | undefined;
}>;
export type QuotationItemDto = z.infer<typeof quotationItemDto>;
export declare const quotationCreateDto: z.ZodObject<{
    clientId: z.ZodString;
    issueDate: z.ZodString;
    validUntil: z.ZodString;
    currency: z.ZodString;
    exchangeRate: z.ZodDefault<z.ZodNumber>;
    notes: z.ZodOptional<z.ZodString>;
    termsConditions: z.ZodOptional<z.ZodString>;
    items: z.ZodArray<z.ZodObject<{
        productId: z.ZodOptional<z.ZodString>;
        name: z.ZodString;
        description: z.ZodOptional<z.ZodString>;
        quantity: z.ZodNumber;
        unitPrice: z.ZodString;
        discountPct: z.ZodDefault<z.ZodNumber>;
        taxRatePct: z.ZodDefault<z.ZodNumber>;
        position: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        name: string;
        unitPrice: string;
        quantity: number;
        discountPct: number;
        taxRatePct: number;
        description?: string | undefined;
        productId?: string | undefined;
        position?: number | undefined;
    }, {
        name: string;
        unitPrice: string;
        quantity: number;
        description?: string | undefined;
        productId?: string | undefined;
        discountPct?: number | undefined;
        taxRatePct?: number | undefined;
        position?: number | undefined;
    }>, "many">;
}, "strip", z.ZodTypeAny, {
    currency: string;
    clientId: string;
    issueDate: string;
    validUntil: string;
    exchangeRate: number;
    items: {
        name: string;
        unitPrice: string;
        quantity: number;
        discountPct: number;
        taxRatePct: number;
        description?: string | undefined;
        productId?: string | undefined;
        position?: number | undefined;
    }[];
    notes?: string | undefined;
    termsConditions?: string | undefined;
}, {
    currency: string;
    clientId: string;
    issueDate: string;
    validUntil: string;
    items: {
        name: string;
        unitPrice: string;
        quantity: number;
        description?: string | undefined;
        productId?: string | undefined;
        discountPct?: number | undefined;
        taxRatePct?: number | undefined;
        position?: number | undefined;
    }[];
    notes?: string | undefined;
    exchangeRate?: number | undefined;
    termsConditions?: string | undefined;
}>;
export type QuotationCreateDto = z.infer<typeof quotationCreateDto>;
export declare const quotationUpdateDto: z.ZodObject<{
    clientId: z.ZodOptional<z.ZodString>;
    issueDate: z.ZodOptional<z.ZodString>;
    validUntil: z.ZodOptional<z.ZodString>;
    currency: z.ZodOptional<z.ZodString>;
    exchangeRate: z.ZodOptional<z.ZodDefault<z.ZodNumber>>;
    notes: z.ZodOptional<z.ZodOptional<z.ZodString>>;
    termsConditions: z.ZodOptional<z.ZodOptional<z.ZodString>>;
    items: z.ZodOptional<z.ZodArray<z.ZodObject<{
        productId: z.ZodOptional<z.ZodString>;
        name: z.ZodString;
        description: z.ZodOptional<z.ZodString>;
        quantity: z.ZodNumber;
        unitPrice: z.ZodString;
        discountPct: z.ZodDefault<z.ZodNumber>;
        taxRatePct: z.ZodDefault<z.ZodNumber>;
        position: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        name: string;
        unitPrice: string;
        quantity: number;
        discountPct: number;
        taxRatePct: number;
        description?: string | undefined;
        productId?: string | undefined;
        position?: number | undefined;
    }, {
        name: string;
        unitPrice: string;
        quantity: number;
        description?: string | undefined;
        productId?: string | undefined;
        discountPct?: number | undefined;
        taxRatePct?: number | undefined;
        position?: number | undefined;
    }>, "many">>;
}, "strip", z.ZodTypeAny, {
    currency?: string | undefined;
    notes?: string | undefined;
    clientId?: string | undefined;
    issueDate?: string | undefined;
    validUntil?: string | undefined;
    exchangeRate?: number | undefined;
    termsConditions?: string | undefined;
    items?: {
        name: string;
        unitPrice: string;
        quantity: number;
        discountPct: number;
        taxRatePct: number;
        description?: string | undefined;
        productId?: string | undefined;
        position?: number | undefined;
    }[] | undefined;
}, {
    currency?: string | undefined;
    notes?: string | undefined;
    clientId?: string | undefined;
    issueDate?: string | undefined;
    validUntil?: string | undefined;
    exchangeRate?: number | undefined;
    termsConditions?: string | undefined;
    items?: {
        name: string;
        unitPrice: string;
        quantity: number;
        description?: string | undefined;
        productId?: string | undefined;
        discountPct?: number | undefined;
        taxRatePct?: number | undefined;
        position?: number | undefined;
    }[] | undefined;
}>;
