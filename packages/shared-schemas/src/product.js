"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.productUpdateDto = exports.productCreateDto = void 0;
const zod_1 = require("zod");
const common_1 = require("./common");
exports.productCreateDto = zod_1.z.object({
    sku: zod_1.z.string().max(64).optional(),
    name: zod_1.z.string().min(1).max(200),
    description: zod_1.z.string().max(2000).optional(),
    unit: zod_1.z.string().default('pcs'),
    unitPrice: common_1.money,
    currency: common_1.isoCurrency,
    hsnSac: zod_1.z.string().optional(),
    category: zod_1.z.string().optional(),
    taxRateId: zod_1.z.string().uuid().optional(),
});
exports.productUpdateDto = exports.productCreateDto.partial();
//# sourceMappingURL=product.js.map