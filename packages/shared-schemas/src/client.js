"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.clientUpdateDto = exports.clientCreateDto = void 0;
const zod_1 = require("zod");
const common_1 = require("./common");
exports.clientCreateDto = zod_1.z.object({
    name: zod_1.z.string().min(1).max(200),
    displayName: zod_1.z.string().max(200).optional(),
    email: zod_1.z.string().email().optional(),
    phone: zod_1.z.string().optional(),
    taxId: zod_1.z.string().optional(),
    notes: zod_1.z.string().max(2000).optional(),
    billingAddress: common_1.address.optional(),
    shippingAddress: common_1.address.optional(),
});
exports.clientUpdateDto = exports.clientCreateDto.partial();
//# sourceMappingURL=client.js.map