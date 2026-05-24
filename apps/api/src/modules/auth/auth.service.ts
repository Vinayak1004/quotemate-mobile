import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { TokenService } from './token.service';
import { MailService } from '../notifications/mail.service';
import { AppConfig } from '../../config/configuration';
import { Role, MembershipStatus, Prisma } from '@prisma/client';
import type {
  SignupDto,
  LoginDto,
  AuthResponse,
} from '@quotemate/shared-schemas';

interface RequestContext {
  ip?: string;
  userAgent?: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly mail: MailService,
    private readonly config: AppConfig,
  ) {}

  // ─── Signup ──────────────────────────────────────────────
  async signup(dto: SignupDto, ctx: RequestContext = {}): Promise<AuthResponse> {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException({ code: 'EMAIL_TAKEN' });

    const passwordHash = await argon2.hash(dto.password);
    const slug = await this.uniqueOrgSlug(dto.organizationName);

    const { user, org, membership } = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { email: dto.email, passwordHash, fullName: dto.fullName },
      });

      const org = await tx.organization.create({
        data: {
          name: dto.organizationName,
          slug,
          country: dto.country,
          currency: dto.currency,
          businessProfile: { create: { legalName: dto.organizationName, country: dto.country } },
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
              status: 'TRIALING',
              currentPeriodEnd: new Date(Date.now() + 14 * 86_400_000),
              trialEndsAt: new Date(Date.now() + 14 * 86_400_000),
            },
          },
        },
      });

      const membership = await tx.membership.create({
        data: { userId: user.id, orgId: org.id, role: Role.OWNER, status: MembershipStatus.ACTIVE },
      });

      return { user, org, membership };
    });

    // Send verification email asynchronously — don't block signup.
    void this.sendVerificationEmail(user.id, user.email).catch((e) =>
      this.logger.warn(`verification email failed: ${(e as Error).message}`),
    );

    const issued = await this.tokens.issue(user.id, user.email, ctx);
    return {
      accessToken: issued.accessToken,
      refreshToken: issued.refreshToken,
      user: { id: user.id, email: user.email, fullName: user.fullName },
      orgs: [{ id: org.id, slug: org.slug, name: org.name, role: membership.role }],
    };
  }

  // ─── Login ───────────────────────────────────────────────
  async login(dto: LoginDto, ctx: RequestContext = {}): Promise<AuthResponse> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      include: { memberships: { include: { org: true }, where: { status: 'ACTIVE' } } },
    });
    if (!user) throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS' });

    const ok = await argon2.verify(user.passwordHash, dto.password);
    if (!ok) throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS' });

    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const issued = await this.tokens.issue(user.id, user.email, ctx);

    return {
      accessToken: issued.accessToken,
      refreshToken: issued.refreshToken,
      user: { id: user.id, email: user.email, fullName: user.fullName },
      orgs: user.memberships.map((m) => ({
        id: m.orgId,
        slug: m.org.slug,
        name: m.org.name,
        role: m.role,
      })),
    };
  }

  // ─── Refresh ─────────────────────────────────────────────
  async refresh(raw: string, ctx: RequestContext = {}) {
    try {
      const rotated = await this.tokens.rotate(raw, ctx);
      return { accessToken: rotated.accessToken, refreshToken: rotated.refreshToken };
    } catch (e) {
      throw new UnauthorizedException({ code: (e as Error).message });
    }
  }

  // ─── Logout ──────────────────────────────────────────────
  async logout(raw: string | undefined) {
    if (raw) await this.tokens.revoke(raw);
  }

  // ─── Password reset ──────────────────────────────────────
  async forgotPassword(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) return; // Don't leak existence.

    const raw = randomBytes(32).toString('base64url');
    const tokenHash = this.tokens.hash(raw);
    await this.prisma.passwordReset.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + 60 * 60_000), // 1h
      },
    });

    const link = `${this.config.appUrl}/reset-password?token=${raw}`;
    await this.mail.sendPasswordReset(user.email, user.fullName, link);
  }

  async resetPassword(token: string, password: string) {
    const tokenHash = this.tokens.hash(token);
    const reset = await this.prisma.passwordReset.findUnique({ where: { tokenHash } });
    if (!reset || reset.usedAt || reset.expiresAt < new Date()) {
      throw new BadRequestException({ code: 'RESET_INVALID' });
    }
    const passwordHash = await argon2.hash(password);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: reset.userId }, data: { passwordHash } }),
      this.prisma.passwordReset.update({
        where: { id: reset.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: reset.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
  }

  // ─── Email verification ──────────────────────────────────
  async sendVerificationEmail(userId: string, email: string) {
    const raw = randomBytes(32).toString('base64url');
    const tokenHash = this.tokens.hash(raw);
    await this.prisma.emailVerification.create({
      data: { userId, tokenHash, expiresAt: new Date(Date.now() + 24 * 3600_000) },
    });
    const link = `${this.config.appUrl}/verify-email?token=${raw}`;
    await this.mail.sendEmailVerification(email, link);
  }

  async verifyEmail(token: string) {
    const tokenHash = this.tokens.hash(token);
    const rec = await this.prisma.emailVerification.findUnique({ where: { tokenHash } });
    if (!rec || rec.usedAt || rec.expiresAt < new Date()) {
      throw new BadRequestException({ code: 'VERIFICATION_INVALID' });
    }
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: rec.userId },
        data: { emailVerifiedAt: new Date() },
      }),
      this.prisma.emailVerification.update({ where: { id: rec.id }, data: { usedAt: new Date() } }),
    ]);
  }

  // ─── Helpers ─────────────────────────────────────────────
  private async uniqueOrgSlug(name: string): Promise<string> {
    const base = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'workspace';

    let attempt = base;
    let n = 0;
    // Race-tolerant: catch unique violation on insert.
    while (await this.prisma.organization.findUnique({ where: { slug: attempt } })) {
      n += 1;
      attempt = `${base}-${n}`;
      if (n > 50) attempt = `${base}-${Date.now().toString(36)}`;
    }
    return attempt;
  }
}

// Ensures Prisma type import isn't tree-shaken if unused elsewhere.
export type _PrismaPlaceholder = Prisma.UserCreateInput;
