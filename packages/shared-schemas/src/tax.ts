import { z } from 'zod';

export const taxRateCreateDto = z.object({
  name: z.string().min(1).max(64),
  rate: z.number().min(0).max(100),
  compound: z.boolean().default(false),
  inclusive: z.boolean().default(false),
});
export type TaxRateCreateDto = z.infer<typeof taxRateCreateDto>;

export const taxRateUpdateDto = taxRateCreateDto.partial();
