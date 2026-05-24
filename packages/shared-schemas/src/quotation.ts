import { z } from 'zod';
import { isoCurrency, isoDate, money, uuid } from './common';

export const quotationStatus = z.enum([
  'DRAFT',
  'SENT',
  'VIEWED',
  'ACCEPTED',
  'REJECTED',
  'EXPIRED',
  'CONVERTED',
]);
export type QuotationStatus = z.infer<typeof quotationStatus>;

export const quotationItemDto = z.object({
  productId: uuid.optional(),
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  quantity: z.coerce.number().positive(),
  unitPrice: money,
  discountPct: z.coerce.number().min(0).max(100).default(0),
  taxRatePct: z.coerce.number().min(0).max(100).default(0),
  position: z.number().int().nonnegative().optional(),
});
export type QuotationItemDto = z.infer<typeof quotationItemDto>;

export const quotationCreateDto = z.object({
  clientId: uuid,
  issueDate: isoDate,
  validUntil: isoDate,
  currency: isoCurrency,
  exchangeRate: z.coerce.number().positive().default(1),
  notes: z.string().max(2000).optional(),
  termsConditions: z.string().max(5000).optional(),
  items: z.array(quotationItemDto).min(1),
});
export type QuotationCreateDto = z.infer<typeof quotationCreateDto>;

export const quotationUpdateDto = quotationCreateDto.partial();
