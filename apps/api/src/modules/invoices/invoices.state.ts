import { InvoiceStatus } from '@prisma/client';

export const INVOICE_TRANSITIONS: Record<InvoiceStatus, InvoiceStatus[]> = {
  DRAFT:   ['SENT', 'VOID'],
  SENT:    ['PARTIAL', 'PAID', 'OVERDUE', 'VOID'],
  PARTIAL: ['PAID', 'OVERDUE', 'VOID'],
  OVERDUE: ['PARTIAL', 'PAID', 'VOID'],
  PAID:    ['VOID'],
  VOID:    [],
};

export function canTransition(from: InvoiceStatus, to: InvoiceStatus): boolean {
  return INVOICE_TRANSITIONS[from].includes(to);
}

export const INVOICE_LOCKED_FOR_EDIT: ReadonlySet<InvoiceStatus> = new Set([
  'PAID',
  'VOID',
]);
