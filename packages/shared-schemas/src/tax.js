"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.taxRateUpdateDto = exports.taxRateCreateDto = void 0;
const zod_1 = require("zod");
exports.taxRateCreateDto = zod_1.z.object({
    name: zod_1.z.string().min(1).max(64),
    rate: zod_1.z.number().min(0).max(100),
    compound: zod_1.z.boolean().default(false),
    inclusive: zod_1.z.boolean().default(false),
});
exports.taxRateUpdateDto = exports.taxRateCreateDto.partial();
//# sourceMappingURL=tax.js.map