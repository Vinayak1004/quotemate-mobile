import { z } from 'zod';
export declare const paymentMethod: z.ZodEnum<["CASH", "BANK", "CARD", "STRIPE", "OTHER"]>;
export type PaymentMethod = z.infer<typeof paymentMethod>;
export declare const paymentCreateDto: z.ZodObject<{
    invoiceId: z.ZodString;
    amount: z.ZodString;
    currency: z.ZodString;
    method: z.ZodEnum<["CASH", "BANK", "CARD", "STRIPE", "OTHER"]>;
    reference: z.ZodOptional<z.ZodString>;
    paidAt: z.ZodString;
    notes: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    currency: string;
    invoiceId: string;
    amount: string;
    method: "CASH" | "BANK" | "CARD" | "STRIPE" | "OTHER";
    paidAt: string;
    notes?: string | undefined;
    reference?: string | undefined;
}, {
    currency: string;
    invoiceId: string;
    amount: string;
    method: "CASH" | "BANK" | "CARD" | "STRIPE" | "OTHER";
    paidAt: string;
    notes?: string | undefined;
    reference?: string | undefined;
}>;
export type PaymentCreateDto = z.infer<typeof paymentCreateDto>;
