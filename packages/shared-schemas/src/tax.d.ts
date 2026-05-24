import { z } from 'zod';
export declare const taxRateCreateDto: z.ZodObject<{
    name: z.ZodString;
    rate: z.ZodNumber;
    compound: z.ZodDefault<z.ZodBoolean>;
    inclusive: z.ZodDefault<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    inclusive: boolean;
    name: string;
    rate: number;
    compound: boolean;
}, {
    name: string;
    rate: number;
    inclusive?: boolean | undefined;
    compound?: boolean | undefined;
}>;
export type TaxRateCreateDto = z.infer<typeof taxRateCreateDto>;
export declare const taxRateUpdateDto: z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    rate: z.ZodOptional<z.ZodNumber>;
    compound: z.ZodOptional<z.ZodDefault<z.ZodBoolean>>;
    inclusive: z.ZodOptional<z.ZodDefault<z.ZodBoolean>>;
}, "strip", z.ZodTypeAny, {
    inclusive?: boolean | undefined;
    name?: string | undefined;
    rate?: number | undefined;
    compound?: boolean | undefined;
}, {
    inclusive?: boolean | undefined;
    name?: string | undefined;
    rate?: number | undefined;
    compound?: boolean | undefined;
}>;
