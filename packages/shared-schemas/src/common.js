"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.address = exports.paginationQuery = exports.money = exports.isoCurrency = exports.isoCountry = exports.isoDate = exports.uuid = void 0;
const zod_1 = require("zod");
exports.uuid = zod_1.z.string().uuid();
exports.isoDate = zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD');
exports.isoCountry = zod_1.z.string().length(2);
exports.isoCurrency = zod_1.z.string().length(3);
/** Money stored as a string to preserve decimal precision through JSON. */
exports.money = zod_1.z.string().regex(/^-?\d+(\.\d{1,4})?$/, 'invalid money value');
exports.paginationQuery = zod_1.z.object({
    cursor: zod_1.z.string().optional(),
    limit: zod_1.z.coerce.number().int().min(1).max(100).default(20),
    q: zod_1.z.string().trim().optional(),
});
exports.address = zod_1.z.object({
    line1: zod_1.z.string().optional(),
    line2: zod_1.z.string().optional(),
    city: zod_1.z.string().optional(),
    state: zod_1.z.string().optional(),
    postalCode: zod_1.z.string().optional(),
    country: exports.isoCountry.optional(),
});
//# sourceMappingURL=common.js.map