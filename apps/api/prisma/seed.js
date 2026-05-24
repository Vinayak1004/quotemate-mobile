"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const argon2 = __importStar(require("argon2"));
const prisma = new client_1.PrismaClient();
async function main() {
    // ─── Plans ─────────────────────────────────────────────
    await prisma.plan.upsert({
        where: { id: 'free' },
        update: {},
        create: {
            id: 'free',
            name: 'Free',
            priceMonthly: 0,
            priceYearly: 0,
            sortOrder: 0,
            features: {
                maxUsers: 1,
                maxClients: 10,
                maxProducts: 20,
                aiCreditsMonthly: 10,
                customBranding: false,
                customTemplates: false,
            },
        },
    });
    await prisma.plan.upsert({
        where: { id: 'pro' },
        update: {},
        create: {
            id: 'pro',
            name: 'Pro',
            priceMonthly: 1900,
            priceYearly: 19000,
            sortOrder: 1,
            features: {
                maxUsers: 5,
                maxClients: 500,
                maxProducts: 1000,
                aiCreditsMonthly: 500,
                customBranding: true,
                customTemplates: true,
            },
        },
    });
    await prisma.plan.upsert({
        where: { id: 'business' },
        update: {},
        create: {
            id: 'business',
            name: 'Business',
            priceMonthly: 4900,
            priceYearly: 49000,
            sortOrder: 2,
            features: {
                maxUsers: 25,
                maxClients: -1,
                maxProducts: -1,
                aiCreditsMonthly: 5000,
                customBranding: true,
                customTemplates: true,
                prioritySupport: true,
            },
        },
    });
    // ─── Demo tenant ───────────────────────────────────────
    const passwordHash = await argon2.hash('Demo1234!');
    const user = await prisma.user.upsert({
        where: { email: 'demo@quotemate.app' },
        update: {},
        create: {
            email: 'demo@quotemate.app',
            passwordHash,
            fullName: 'Demo Owner',
            emailVerifiedAt: new Date(),
        },
    });
    const org = await prisma.organization.upsert({
        where: { slug: 'demo' },
        update: {},
        create: {
            slug: 'demo',
            name: 'Demo Co.',
            country: 'US',
            currency: 'USD',
            timezone: 'America/New_York',
            memberships: {
                create: {
                    userId: user.id,
                    role: client_1.Role.OWNER,
                    status: client_1.MembershipStatus.ACTIVE,
                },
            },
            businessProfile: {
                create: {
                    legalName: 'Demo Co. LLC',
                    email: 'billing@demo.example',
                    country: 'US',
                },
            },
            numberSequences: {
                createMany: {
                    data: [
                        { kind: 'QUOTATION', prefix: 'QTN-', pattern: '{prefix}{yyyy}-{seq:5}' },
                        { kind: 'INVOICE', prefix: 'INV-', pattern: '{prefix}{yyyy}-{seq:5}' },
                    ],
                },
            },
            subscription: {
                create: {
                    planId: 'free',
                    status: 'ACTIVE',
                    currentPeriodEnd: new Date(Date.now() + 30 * 86400_000),
                },
            },
        },
    });
    // ─── A default VAT rate ────────────────────────────────
    await prisma.taxRate.create({
        data: { orgId: org.id, name: 'VAT 20%', rate: '20.000' },
    });
    console.log('Seed complete:');
    console.log('  Login:    demo@quotemate.app / Demo1234!');
    console.log('  Org slug: demo');
}
main()
    .catch((e) => {
    console.error(e);
    process.exit(1);
})
    .finally(() => prisma.$disconnect());
//# sourceMappingURL=seed.js.map