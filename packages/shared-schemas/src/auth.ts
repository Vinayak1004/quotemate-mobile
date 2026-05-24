import { z } from 'zod';

export const signupDto = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  organizationName: z.string().min(2).max(120),
  country: z.string().length(2),
  currency: z.string().length(3).default('USD'),
});
export type SignupDto = z.infer<typeof signupDto>;

export const loginDto = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
export type LoginDto = z.infer<typeof loginDto>;

export const forgotPasswordDto = z.object({ email: z.string().email() });

export const resetPasswordDto = z.object({
  token: z.string().min(10),
  password: z.string().min(8).max(128),
});

export const refreshDto = z.object({ refreshToken: z.string().optional() });

export const authResponse = z.object({
  accessToken: z.string(),
  refreshToken: z.string().optional(),
  user: z.object({
    id: z.string(),
    email: z.string(),
    fullName: z.string(),
  }),
  orgs: z.array(
    z.object({
      id: z.string(),
      slug: z.string(),
      name: z.string(),
      role: z.string(),
    }),
  ),
});
export type AuthResponse = z.infer<typeof authResponse>;
