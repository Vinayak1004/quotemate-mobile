import Decimal from 'decimal.js';
import { d, money, type Money } from './money';

export interface LineInput {
  quantity: Decimal.Value;
  unitPrice: Decimal.Value;
  discountPct?: Decimal.Value;     // 0..100
  taxRatePct?: Decimal.Value;      // 0..100
  taxInclusive?: boolean;
}

export interface LineComputed {
  gross: Money;          // qty * unitPrice
  discount: Money;
  net: Money;            // gross - discount (excl. tax)
  tax: Money;
  total: Money;          // net + tax
}

export interface DocumentTotals {
  subtotal: Money;       // sum of nets
  discountTotal: Money;
  taxTotal: Money;
  grandTotal: Money;
}

/** Compute a single line's amounts. Supports tax-inclusive pricing. */
export function computeLine(line: LineInput): LineComputed {
  const qty = d(line.quantity);
  const unit = d(line.unitPrice);
  const discountPct = d(line.discountPct ?? 0);
  const taxPct = d(line.taxRatePct ?? 0);

  let gross = qty.times(unit);
  let discount: Decimal;
  let net: Decimal;
  let tax: Decimal;

  if (line.taxInclusive) {
    // Strip tax from gross first, then apply discount on net of tax.
    const divisor = d(100).plus(taxPct).dividedBy(100);
    const netOfTax = gross.dividedBy(divisor);
    discount = netOfTax.times(discountPct).dividedBy(100);
    net = netOfTax.minus(discount);
    tax = net.times(taxPct).dividedBy(100);
    gross = net.plus(tax);
  } else {
    discount = gross.times(discountPct).dividedBy(100);
    net = gross.minus(discount);
    tax = net.times(taxPct).dividedBy(100);
  }

  return {
    gross: money(gross),
    discount: money(discount),
    net: money(net),
    tax: money(tax),
    total: money(net.plus(tax)),
  };
}

export function computeTotals(lines: LineInput[]): {
  lines: LineComputed[];
  totals: DocumentTotals;
} {
  const computed = lines.map(computeLine);
  const subtotal = computed.reduce<Decimal>((a, l) => a.plus(d(l.net)), d(0));
  const discountTotal = computed.reduce<Decimal>((a, l) => a.plus(d(l.discount)), d(0));
  const taxTotal = computed.reduce<Decimal>((a, l) => a.plus(d(l.tax)), d(0));
  const grandTotal = subtotal.plus(taxTotal);

  return {
    lines: computed,
    totals: {
      subtotal: money(subtotal),
      discountTotal: money(discountTotal),
      taxTotal: money(taxTotal),
      grandTotal: money(grandTotal),
    },
  };
}
