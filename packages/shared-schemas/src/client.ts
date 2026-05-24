import { z } from 'zod';
import { address } from './common';

export const clientCreateDto = z.object({
  name: z.string().min(1).max(200),
  displayName: z.string().max(200).optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  taxId: z.string().optional(),
  notes: z.string().max(2000).optional(),
  billingAddress: address.optional(),
  shippingAddress: address.optional(),
});
export type ClientCreateDto = z.infer<typeof clientCreateDto>;

export const clientUpdateDto = clientCreateDto.partial();
