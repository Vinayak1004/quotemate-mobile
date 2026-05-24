import { computeTotals, type LineInput } from '@quotemate/utils';

export interface LineInputDto {
  productId?: string;
  name: string;
  description?: string;
  quantity: number | string;
  unitPrice: string;
  discountPct?: number;
  taxRatePct?: number;
  position?: number;
}

export interface ComputedLineRow extends LineInputDto {
  position: number;
  lineTotal: string;       // net + tax, as decimal string
}

export interface ComputedDocument {
  items: ComputedLineRow[];
  totals: {
    subtotal: string;
    discountTotal: string;
    taxTotal: string;
    grandTotal: string;
  };
}

/**
 * Recomputes line totals and document totals from the raw input. The client's
 * `lineTotal` is ignored — only quantity/unitPrice/discount/tax matter.
 */
export function recomputeDocument(items: LineInputDto[]): ComputedDocument {
  const lineInputs: LineInput[] = items.map((i) => ({
    quantity: i.quantity,
    unitPrice: i.unitPrice,
    discountPct: i.discountPct ?? 0,
    taxRatePct: i.taxRatePct ?? 0,
  }));
  const { lines, totals } = computeTotals(lineInputs);

  const rows: ComputedLineRow[] = items.map((i, idx) => ({
    ...i,
    position: i.position ?? idx,
    lineTotal: lines[idx]!.total,
  }));
  return { items: rows, totals };
}
