import { z } from 'zod';
export declare const invoiceStatus: z.ZodEnum<["DRAFT", "SENT", "PARTIAL", "PAID", "OVERDUE", "VOID"]>;
export type InvoiceStatus = z.infer<typeof invoiceStatus>;
export declare const invoiceItemDto: z.ZodObject<{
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
export type InvoiceItemDto = z.infer<typeof invoiceItemDto>;
export declare const invoiceCreateDto: z.ZodObject<{
    clientId: z.ZodString;
    quotationId: z.ZodOptional<z.ZodString>;
    issueDate: z.ZodString;
    dueDate: z.ZodString;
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
    dueDate: string;
    notes?: string | undefined;
    termsConditions?: string | undefined;
    quotationId?: string | undefined;
}, {
    currency: string;
    clientId: string;
    issueDate: string;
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
    dueDate: string;
    notes?: string | undefined;
    exchangeRate?: number | undefined;
    termsConditions?: string | undefined;
    quotationId?: string | undefined;
}>;
export type InvoiceCreateDto = z.infer<typeof invoiceCreateDto>;
export declare const invoiceUpdateDto: z.ZodObject<{
    clientId: z.ZodOptional<z.ZodString>;
    quotationId: z.ZodOptional<z.ZodOptional<z.ZodString>>;
    issueDate: z.ZodOptional<z.ZodString>;
    dueDate: z.ZodOptional<z.ZodString>;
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
    quotationId?: string | undefined;
    dueDate?: string | undefined;
}, {
    currency?: string | undefined;
    notes?: string | undefined;
    clientId?: string | undefined;
    issueDate?: string | undefined;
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
    quotationId?: string | undefined;
    dueDate?: string | undefined;
}>;
