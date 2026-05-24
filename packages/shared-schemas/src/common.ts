import { z } from 'zod';

export const uuid = z.string().uuid();
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD');
export const isoCountry = z.string().length(2);
export const isoCurrency = z.string().length(3);

/** Money stored as a string to preserve decimal precision through JSON. */
export const money = z.string().regex(/^-?\d+(\.\d{1,4})?$/, 'invalid money value');

export const paginationQuery = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().optional(),
});
export type PaginationQuery = z.infer<typeof paginationQuery>;

export const address = z.object({
  line1: z.string().optional(),
  line2: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  postalCode: z.string().optional(),
  country: isoCountry.optional(),
});
export type Address = z.infer<typeof address>;
