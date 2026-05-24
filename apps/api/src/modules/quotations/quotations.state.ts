import { QuotationStatus } from '@prisma/client';

/**
 * Allowed quotation status transitions. Anything not listed is rejected
 * with a 409. Drives the state machine in QuotationsService.transition().
 */
export const QUOTATION_TRANSITIONS: Record<QuotationStatus, QuotationStatus[]> = {
  DRAFT:     ['SENT', 'EXPIRED'],
  SENT:      ['VIEWED', 'ACCEPTED', 'REJECTED', 'EXPIRED'],
  VIEWED:    ['ACCEPTED', 'REJECTED', 'EXPIRED'],
  ACCEPTED:  ['CONVERTED', 'EXPIRED'],
  REJECTED:  [],
  EXPIRED:   [],
  CONVERTED: [],
};

export function canTransition(from: QuotationStatus, to: QuotationStatus): boolean {
  return QUOTATION_TRANSITIONS[from].includes(to);
}

/** Statuses past which the document is considered immutable (no edits). */
export const QUOTATION_LOCKED: ReadonlySet<QuotationStatus> = new Set([
  'ACCEPTED',
  'REJECTED',
  'EXPIRED',
  'CONVERTED',
]);
