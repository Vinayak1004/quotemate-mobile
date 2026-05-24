"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authResponse = exports.refreshDto = exports.resetPasswordDto = exports.forgotPasswordDto = exports.loginDto = exports.signupDto = void 0;
const zod_1 = require("zod");
exports.signupDto = zod_1.z.object({
    fullName: zod_1.z.string().min(2).max(120),
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(8).max(128),
    organizationName: zod_1.z.string().min(2).max(120),
    country: zod_1.z.string().length(2),
    currency: zod_1.z.string().length(3).default('USD'),
});
exports.loginDto = zod_1.z.object({
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(1),
});
exports.forgotPasswordDto = zod_1.z.object({ email: zod_1.z.string().email() });
exports.resetPasswordDto = zod_1.z.object({
    token: zod_1.z.string().min(10),
    password: zod_1.z.string().min(8).max(128),
});
exports.refreshDto = zod_1.z.object({ refreshToken: zod_1.z.string().optional() });
exports.authResponse = zod_1.z.object({
    accessToken: zod_1.z.string(),
    refreshToken: zod_1.z.string().optional(),
    user: zod_1.z.object({
        id: zod_1.z.string(),
        email: zod_1.z.string(),
        fullName: zod_1.z.string(),
    }),
    orgs: zod_1.z.array(zod_1.z.object({
        id: zod_1.z.string(),
        slug: zod_1.z.string(),
        name: zod_1.z.string(),
        role: zod_1.z.string(),
    })),
});
//# sourceMappingURL=auth.js.map