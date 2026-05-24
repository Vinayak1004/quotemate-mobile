"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.paymentCreateDto = exports.paymentMethod = void 0;
const zod_1 = require("zod");
const common_1 = require("./common");
exports.paymentMethod = zod_1.z.enum(['CASH', 'BANK', 'CARD', 'STRIPE', 'OTHER']);
exports.paymentCreateDto = zod_1.z.object({
    invoiceId: common_1.uuid,
    amount: common_1.money,
    currency: common_1.isoCurrency,
    method: exports.paymentMethod,
    reference: zod_1.z.string().max(120).optional(),
    paidAt: common_1.isoDate,
    notes: zod_1.z.string().max(1000).optional(),
});
//# sourceMappingURL=payment.js.map