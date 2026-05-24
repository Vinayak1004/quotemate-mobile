"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.computeLine = computeLine;
exports.computeTotals = computeTotals;
const money_1 = require("./money");
/** Compute a single line's amounts. Supports tax-inclusive pricing. */
function computeLine(line) {
    const qty = (0, money_1.d)(line.quantity);
    const unit = (0, money_1.d)(line.unitPrice);
    const discountPct = (0, money_1.d)(line.discountPct ?? 0);
    const taxPct = (0, money_1.d)(line.taxRatePct ?? 0);
    let gross = qty.times(unit);
    let discount;
    let net;
    let tax;
    if (line.taxInclusive) {
        // Strip tax from gross first, then apply discount on net of tax.
        const divisor = (0, money_1.d)(100).plus(taxPct).dividedBy(100);
        const netOfTax = gross.dividedBy(divisor);
        discount = netOfTax.times(discountPct).dividedBy(100);
        net = netOfTax.minus(discount);
        tax = net.times(taxPct).dividedBy(100);
        gross = net.plus(tax);
    }
    else {
        discount = gross.times(discountPct).dividedBy(100);
        net = gross.minus(discount);
        tax = net.times(taxPct).dividedBy(100);
    }
    return {
        gross: (0, money_1.money)(gross),
        discount: (0, money_1.money)(discount),
        net: (0, money_1.money)(net),
        tax: (0, money_1.money)(tax),
        total: (0, money_1.money)(net.plus(tax)),
    };
}
function computeTotals(lines) {
    const computed = lines.map(computeLine);
    const subtotal = computed.reduce((a, l) => a.plus((0, money_1.d)(l.net)), (0, money_1.d)(0));
    const discountTotal = computed.reduce((a, l) => a.plus((0, money_1.d)(l.discount)), (0, money_1.d)(0));
    const taxTotal = computed.reduce((a, l) => a.plus((0, money_1.d)(l.tax)), (0, money_1.d)(0));
    const grandTotal = subtotal.plus(taxTotal);
    return {
        lines: computed,
        totals: {
            subtotal: (0, money_1.money)(subtotal),
            discountTotal: (0, money_1.money)(discountTotal),
            taxTotal: (0, money_1.money)(taxTotal),
            grandTotal: (0, money_1.money)(grandTotal),
        },
    };
}
//# sourceMappingURL=totals.js.map