import { z } from 'zod';
import { isoCurrency, isoDate, money, uuid } from './common';

export const invoiceStatus = z.enum([
  'DRAFT',
  'SENT',
  'PARTIAL',
  'PAID',
  'OVERDUE',
  'VOID',
]);
export type InvoiceStatus = z.infer<typeof invoiceStatus>;

export const invoiceItemDto = z.object({
  productId: uuid.optional(),
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  quantity: z.coerce.number().positive(),
  unitPrice: money,
  discountPct: z.coerce.number().min(0).max(100).default(0),
  taxRatePct: z.coerce.number().min(0).max(100).default(0),
  position: z.number().int().nonnegative().optional(),
});
export type InvoiceItemDto = z.infer<typeof invoiceItemDto>;

export const invoiceCreateDto = z.object({
  clientId: uuid,
  quotationId: uuid.optional(),
  issueDate: isoDate,
  dueDate: isoDate,
  currency: isoCurrency,
  exchangeRate: z.coerce.number().positive().default(1),
  notes: z.string().max(2000).optional(),
  termsConditions: z.string().max(5000).optional(),
  items: z.array(invoiceItemDto).min(1),
});
export type InvoiceCreateDto = z.infer<typeof invoiceCreateDto>;

export const invoiceUpdateDto = invoiceCreateDto.partial();
