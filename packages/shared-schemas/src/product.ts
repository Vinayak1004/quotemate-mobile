import { z } from 'zod';
import { isoCurrency, money } from './common';

export const productCreateDto = z.object({
  sku: z.string().max(64).optional(),
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  unit: z.string().default('pcs'),
  unitPrice: money,
  currency: isoCurrency,
  hsnSac: z.string().optional(),
  category: z.string().optional(),
  taxRateId: z.string().uuid().optional(),
});
export type ProductCreateDto = z.infer<typeof productCreateDto>;

export const productUpdateDto = productCreateDto.partial();
