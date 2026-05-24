import Decimal from 'decimal.js';
import { type Money } from './money';
export interface LineInput {
    quantity: Decimal.Value;
    unitPrice: Decimal.Value;
    discountPct?: Decimal.Value;
    taxRatePct?: Decimal.Value;
    taxInclusive?: boolean;
}
export interface LineComputed {
    gross: Money;
    discount: Money;
    net: Money;
    tax: Money;
    total: Money;
}
export interface DocumentTotals {
    subtotal: Money;
    discountTotal: Money;
    taxTotal: Money;
    grandTotal: Money;
}
/** Compute a single line's amounts. Supports tax-inclusive pricing. */
export declare function computeLine(line: LineInput): LineComputed;
export declare function computeTotals(lines: LineInput[]): {
    lines: LineComputed[];
    totals: DocumentTotals;
};
