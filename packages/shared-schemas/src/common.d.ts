import { z } from 'zod';
export declare const uuid: z.ZodString;
export declare const isoDate: z.ZodString;
export declare const isoCountry: z.ZodString;
export declare const isoCurrency: z.ZodString;
/** Money stored as a string to preserve decimal precision through JSON. */
export declare const money: z.ZodString;
export declare const paginationQuery: z.ZodObject<{
    cursor: z.ZodOptional<z.ZodString>;
    limit: z.ZodDefault<z.ZodNumber>;
    q: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    limit: number;
    cursor?: string | undefined;
    q?: string | undefined;
}, {
    cursor?: string | undefined;
    limit?: number | undefined;
    q?: string | undefined;
}>;
export type PaginationQuery = z.infer<typeof paginationQuery>;
export declare const address: z.ZodObject<{
    line1: z.ZodOptional<z.ZodString>;
    line2: z.ZodOptional<z.ZodString>;
    city: z.ZodOptional<z.ZodString>;
    state: z.ZodOptional<z.ZodString>;
    postalCode: z.ZodOptional<z.ZodString>;
    country: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    line1?: string | undefined;
    line2?: string | undefined;
    city?: string | undefined;
    state?: string | undefined;
    postalCode?: string | undefined;
    country?: string | undefined;
}, {
    line1?: string | undefined;
    line2?: string | undefined;
    city?: string | undefined;
    state?: string | undefined;
    postalCode?: string | undefined;
    country?: string | undefined;
}>;
export type Address = z.infer<typeof address>;
