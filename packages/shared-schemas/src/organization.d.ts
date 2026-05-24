import { z } from 'zod';
export declare const orgCreateDto: z.ZodObject<{
    name: z.ZodString;
    country: z.ZodString;
    currency: z.ZodString;
    timezone: z.ZodDefault<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    name: string;
    country: string;
    currency: string;
    timezone: string;
}, {
    name: string;
    country: string;
    currency: string;
    timezone?: string | undefined;
}>;
export declare const orgUpdateDto: z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    country: z.ZodOptional<z.ZodString>;
    currency: z.ZodOptional<z.ZodString>;
    timezone: z.ZodOptional<z.ZodDefault<z.ZodString>>;
}, "strip", z.ZodTypeAny, {
    name?: string | undefined;
    country?: string | undefined;
    currency?: string | undefined;
    timezone?: string | undefined;
}, {
    name?: string | undefined;
    country?: string | undefined;
    currency?: string | undefined;
    timezone?: string | undefined;
}>;
export declare const businessProfileDto: z.ZodObject<{
    line1: z.ZodOptional<z.ZodString>;
    line2: z.ZodOptional<z.ZodString>;
    city: z.ZodOptional<z.ZodString>;
    state: z.ZodOptional<z.ZodString>;
    postalCode: z.ZodOptional<z.ZodString>;
    country: z.ZodOptional<z.ZodString>;
    legalName: z.ZodString;
    tradeName: z.ZodOptional<z.ZodString>;
    taxId: z.ZodOptional<z.ZodString>;
    taxScheme: z.ZodOptional<z.ZodString>;
    email: z.ZodOptional<z.ZodString>;
    phone: z.ZodOptional<z.ZodString>;
    websiteUrl: z.ZodOptional<z.ZodString>;
    logoUrl: z.ZodOptional<z.ZodString>;
    signatureUrl: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    legalName: string;
    line1?: string | undefined;
    line2?: string | undefined;
    city?: string | undefined;
    state?: string | undefined;
    postalCode?: string | undefined;
    country?: string | undefined;
    email?: string | undefined;
    tradeName?: string | undefined;
    taxId?: string | undefined;
    taxScheme?: string | undefined;
    phone?: string | undefined;
    websiteUrl?: string | undefined;
    logoUrl?: string | undefined;
    signatureUrl?: string | undefined;
}, {
    legalName: string;
    line1?: string | undefined;
    line2?: string | undefined;
    city?: string | undefined;
    state?: string | undefined;
    postalCode?: string | undefined;
    country?: string | undefined;
    email?: string | undefined;
    tradeName?: string | undefined;
    taxId?: string | undefined;
    taxScheme?: string | undefined;
    phone?: string | undefined;
    websiteUrl?: string | undefined;
    logoUrl?: string | undefined;
    signatureUrl?: string | undefined;
}>;
export type BusinessProfileDto = z.infer<typeof businessProfileDto>;
export declare const inviteMemberDto: z.ZodObject<{
    email: z.ZodString;
    role: z.ZodEnum<["ADMIN", "ACCOUNTANT", "SALES", "VIEWER"]>;
}, "strip", z.ZodTypeAny, {
    role: "ADMIN" | "ACCOUNTANT" | "SALES" | "VIEWER";
    email: string;
}, {
    role: "ADMIN" | "ACCOUNTANT" | "SALES" | "VIEWER";
    email: string;
}>;
