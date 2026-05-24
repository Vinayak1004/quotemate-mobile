"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.invoiceUpdateDto = exports.invoiceCreateDto = exports.invoiceItemDto = exports.invoiceStatus = void 0;
const zod_1 = require("zod");
const common_1 = require("./common");
exports.invoiceStatus = zod_1.z.enum([
    'DRAFT',
    'SENT',
    'PARTIAL',
    'PAID',
    'OVERDUE',
    'VOID',
]);
exports.invoiceItemDto = zod_1.z.object({
    productId: common_1.uuid.optional(),
    name: zod_1.z.string().min(1).max(200),
    description: zod_1.z.string().max(2000).optional(),
    quantity: zod_1.z.coerce.number().positive(),
    unitPrice: common_1.money,
    discountPct: zod_1.z.coerce.number().min(0).max(100).default(0),
    taxRatePct: zod_1.z.coerce.number().min(0).max(100).default(0),
    position: zod_1.z.number().int().nonnegative().optional(),
});
exports.invoiceCreateDto = zod_1.z.object({
    clientId: common_1.uuid,
    quotationId: common_1.uuid.optional(),
    issueDate: common_1.isoDate,
    dueDate: common_1.isoDate,
    currency: common_1.isoCurrency,
    exchangeRate: zod_1.z.coerce.number().positive().default(1),
    notes: zod_1.z.string().max(2000).optional(),
    termsConditions: zod_1.z.string().max(5000).optional(),
    items: zod_1.z.array(exports.invoiceItemDto).min(1),
});
exports.invoiceUpdateDto = exports.invoiceCreateDto.partial();
//# sourceMappingURL=invoice.js.map