import { z } from 'zod';
import { address, isoCountry, isoCurrency } from './common';

export const orgCreateDto = z.object({
  name: z.string().min(2).max(120),
  country: isoCountry,
  currency: isoCurrency,
  timezone: z.string().default('UTC'),
});

export const orgUpdateDto = orgCreateDto.partial();

export const businessProfileDto = z.object({
  legalName: z.string().min(2),
  tradeName: z.string().optional(),
  taxId: z.string().optional(),
  taxScheme: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  websiteUrl: z.string().url().optional(),
  logoUrl: z.string().url().optional(),
  signatureUrl: z.string().url().optional(),
  ...address.shape,
});
export type BusinessProfileDto = z.infer<typeof businessProfileDto>;

export const inviteMemberDto = z.object({
  email: z.string().email(),
  role: z.enum(['ADMIN', 'ACCOUNTANT', 'SALES', 'VIEWER']),
});
