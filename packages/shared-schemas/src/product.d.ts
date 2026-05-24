import { z } from 'zod';
export declare const productCreateDto: z.ZodObject<{
    sku: z.ZodOptional<z.ZodString>;
    name: z.ZodString;
    description: z.ZodOptional<z.ZodString>;
    unit: z.ZodDefault<z.ZodString>;
    unitPrice: z.ZodString;
    currency: z.ZodString;
    hsnSac: z.ZodOptional<z.ZodString>;
    category: z.ZodOptional<z.ZodString>;
    taxRateId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    name: string;
    currency: string;
    unit: string;
    unitPrice: string;
    sku?: string | undefined;
    description?: string | undefined;
    hsnSac?: string | undefined;
    category?: string | undefined;
    taxRateId?: string | undefined;
}, {
    name: string;
    currency: string;
    unitPrice: string;
    sku?: string | undefined;
    description?: string | undefined;
    unit?: string | undefined;
    hsnSac?: string | undefined;
    category?: string | undefined;
    taxRateId?: string | undefined;
}>;
export type ProductCreateDto = z.infer<typeof productCreateDto>;
export declare const productUpdateDto: z.ZodObject<{
    sku: z.ZodOptional<z.ZodOptional<z.ZodString>>;
    name: z.ZodOptional<z.ZodString>;
    description: z.ZodOptional<z.ZodOptional<z.ZodString>>;
    unit: z.ZodOptional<z.ZodDefault<z.ZodString>>;
    unitPrice: z.ZodOptional<z.ZodString>;
    currency: z.ZodOptional<z.ZodString>;
    hsnSac: z.ZodOptional<z.ZodOptional<z.ZodString>>;
    category: z.ZodOptional<z.ZodOptional<z.ZodString>>;
    taxRateId: z.ZodOptional<z.ZodOptional<z.ZodString>>;
}, "strip", z.ZodTypeAny, {
    name?: string | undefined;
    currency?: string | undefined;
    sku?: string | undefined;
    description?: string | undefined;
    unit?: string | undefined;
    unitPrice?: string | undefined;
    hsnSac?: string | undefined;
    category?: string | undefined;
    taxRateId?: string | undefined;
}, {
    name?: string | undefined;
    currency?: string | undefined;
    sku?: string | undefined;
    description?: string | undefined;
    unit?: string | undefined;
    unitPrice?: string | undefined;
    hsnSac?: string | undefined;
    category?: string | undefined;
    taxRateId?: string | undefined;
}>;
