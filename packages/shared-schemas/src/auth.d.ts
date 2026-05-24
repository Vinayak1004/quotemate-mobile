import { z } from 'zod';
export declare const signupDto: z.ZodObject<{
    fullName: z.ZodString;
    email: z.ZodString;
    password: z.ZodString;
    organizationName: z.ZodString;
    country: z.ZodString;
    currency: z.ZodDefault<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    country: string;
    fullName: string;
    email: string;
    password: string;
    organizationName: string;
    currency: string;
}, {
    country: string;
    fullName: string;
    email: string;
    password: string;
    organizationName: string;
    currency?: string | undefined;
}>;
export type SignupDto = z.infer<typeof signupDto>;
export declare const loginDto: z.ZodObject<{
    email: z.ZodString;
    password: z.ZodString;
}, "strip", z.ZodTypeAny, {
    email: string;
    password: string;
}, {
    email: string;
    password: string;
}>;
export type LoginDto = z.infer<typeof loginDto>;
export declare const forgotPasswordDto: z.ZodObject<{
    email: z.ZodString;
}, "strip", z.ZodTypeAny, {
    email: string;
}, {
    email: string;
}>;
export declare const resetPasswordDto: z.ZodObject<{
    token: z.ZodString;
    password: z.ZodString;
}, "strip", z.ZodTypeAny, {
    password: string;
    token: string;
}, {
    password: string;
    token: string;
}>;
export declare const refreshDto: z.ZodObject<{
    refreshToken: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    refreshToken?: string | undefined;
}, {
    refreshToken?: string | undefined;
}>;
export declare const authResponse: z.ZodObject<{
    accessToken: z.ZodString;
    refreshToken: z.ZodOptional<z.ZodString>;
    user: z.ZodObject<{
        id: z.ZodString;
        email: z.ZodString;
        fullName: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        id: string;
        fullName: string;
        email: string;
    }, {
        id: string;
        fullName: string;
        email: string;
    }>;
    orgs: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        slug: z.ZodString;
        name: z.ZodString;
        role: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        id: string;
        name: string;
        role: string;
        slug: string;
    }, {
        id: string;
        name: string;
        role: string;
        slug: string;
    }>, "many">;
}, "strip", z.ZodTypeAny, {
    user: {
        id: string;
        fullName: string;
        email: string;
    };
    accessToken: string;
    orgs: {
        id: string;
        name: string;
        role: string;
        slug: string;
    }[];
    refreshToken?: string | undefined;
}, {
    user: {
        id: string;
        fullName: string;
        email: string;
    };
    accessToken: string;
    orgs: {
        id: string;
        name: string;
        role: string;
        slug: string;
    }[];
    refreshToken?: string | undefined;
}>;
export type AuthResponse = z.infer<typeof authResponse>;
