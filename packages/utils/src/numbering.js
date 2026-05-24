"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatNumber = formatNumber;
exports.shouldResetSequence = shouldResetSequence;
/**
 * Document numbering. Pattern tokens:
 *   {prefix}  → static prefix
 *   {yyyy}    → 4-digit year
 *   {yy}      → 2-digit year
 *   {mm}      → 2-digit month
 *   {seq:N}   → zero-padded sequence of width N
 */
function formatNumber(pattern, args) {
    const date = args.date ?? new Date();
    const yyyy = String(date.getUTCFullYear());
    const yy = yyyy.slice(-2);
    const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
    return pattern
        .replace(/\{prefix\}/g, args.prefix ?? '')
        .replace(/\{yyyy\}/g, yyyy)
        .replace(/\{yy\}/g, yy)
        .replace(/\{mm\}/g, mm)
        .replace(/\{seq:(\d+)\}/g, (_, w) => String(args.seq).padStart(Number(w), '0'));
}
function shouldResetSequence(policy, lastResetAt, now = new Date()) {
    if (policy === 'NEVER' || !lastResetAt)
        return false;
    if (policy === 'YEARLY')
        return lastResetAt.getUTCFullYear() !== now.getUTCFullYear();
    if (policy === 'MONTHLY') {
        return (lastResetAt.getUTCFullYear() !== now.getUTCFullYear() ||
            lastResetAt.getUTCMonth() !== now.getUTCMonth());
    }
    return false;
}
//# sourceMappingURL=numbering.js.map