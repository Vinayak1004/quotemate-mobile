import Decimal from 'decimal.js';

// Configure precision once at import time.
Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

export type Money = string; // decimal string, e.g. "199.95"

export const d = (v: Decimal.Value): Decimal => new Decimal(v ?? 0);

export const money = (v: Decimal.Value, scale = 2): Money => d(v).toFixed(scale);

export const add = (...vs: Decimal.Value[]): Decimal =>
  vs.reduce<Decimal>((acc, v) => acc.plus(d(v)), d(0));

export const sub = (a: Decimal.Value, b: Decimal.Value) => d(a).minus(d(b));
export const mul = (a: Decimal.Value, b: Decimal.Value) => d(a).times(d(b));
export const div = (a: Decimal.Value, b: Decimal.Value) => d(a).dividedBy(d(b));

export const pct = (v: Decimal.Value, percentage: Decimal.Value) =>
  d(v).times(d(percentage)).dividedBy(100);

export const formatMoney = (v: Decimal.Value, currency: string, locale = 'en-US'): string =>
  new Intl.NumberFormat(locale, { style: 'currency', currency }).format(d(v).toNumber());
