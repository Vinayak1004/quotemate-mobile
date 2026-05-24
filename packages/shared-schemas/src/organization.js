"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.inviteMemberDto = exports.businessProfileDto = exports.orgUpdateDto = exports.orgCreateDto = void 0;
const zod_1 = require("zod");
const common_1 = require("./common");
exports.orgCreateDto = zod_1.z.object({
    name: zod_1.z.string().min(2).max(120),
    country: common_1.isoCountry,
    currency: common_1.isoCurrency,
    timezone: zod_1.z.string().default('UTC'),
});
exports.orgUpdateDto = exports.orgCreateDto.partial();
exports.businessProfileDto = zod_1.z.object({
    legalName: zod_1.z.string().min(2),
    tradeName: zod_1.z.string().optional(),
    taxId: zod_1.z.string().optional(),
    taxScheme: zod_1.z.string().optional(),
    email: zod_1.z.string().email().optional(),
    phone: zod_1.z.string().optional(),
    websiteUrl: zod_1.z.string().url().optional(),
    logoUrl: zod_1.z.string().url().optional(),
    signatureUrl: zod_1.z.string().url().optional(),
    ...common_1.address.shape,
});
exports.inviteMemberDto = zod_1.z.object({
    email: zod_1.z.string().email(),
    role: zod_1.z.enum(['ADMIN', 'ACCOUNTANT', 'SALES', 'VIEWER']),
});
//# sourceMappingURL=organization.js.map