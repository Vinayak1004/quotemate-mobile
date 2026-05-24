import { z } from 'zod';
import { isoCurrency, isoDate, money, uuid } from './common';

export const paymentMethod = z.enum(['CASH', 'BANK', 'CARD', 'STRIPE', 'OTHER']);
export type PaymentMethod = z.infer<typeof paymentMethod>;

export const paymentCreateDto = z.object({
  invoiceId: uuid,
  amount: money,
  currency: isoCurrency,
  method: paymentMethod,
  reference: z.string().max(120).optional(),
  paidAt: isoDate,
  notes: z.string().max(1000).optional(),
});
export type PaymentCreateDto = z.infer<typeof paymentCreateDto>;
