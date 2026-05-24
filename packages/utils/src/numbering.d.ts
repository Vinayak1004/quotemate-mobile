/**
 * Document numbering. Pattern tokens:
 *   {prefix}  → static prefix
 *   {yyyy}    → 4-digit year
 *   {yy}      → 2-digit year
 *   {mm}      → 2-digit month
 *   {seq:N}   → zero-padded sequence of width N
 */
export declare function formatNumber(pattern: string, args: {
    prefix?: string;
    date?: Date;
    seq: number;
}): string;
export declare function shouldResetSequence(policy: 'NEVER' | 'YEARLY' | 'MONTHLY', lastResetAt: Date | null, now?: Date): boolean;
