import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AppConfig } from '../../config/configuration';
import type { JwtPayload } from './strategies/jwt.strategy';

export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class TokenService {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
  ) {}

  /** Issue a fresh access + refresh pair, persisting the refresh hash. */
  async issue(userId: string, email: string, ctx: { ip?: string; userAgent?: string } = {}) {
    const accessToken = await this.jwt.signAsync(
      { sub: userId, email } satisfies JwtPayload,
      {
        secret: this.config.jwt.accessSecret,
        expiresIn: this.config.jwt.accessTtl,
      },
    );

    const raw = randomBytes(48).toString('base64url');
    const tokenHash = this.hash(raw);
    const ttlMs = this.parseDurationMs(this.config.jwt.refreshTtl);

    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash,
        userAgent: ctx.userAgent ?? null,
        ip: ctx.ip ?? null,
        expiresAt: new Date(Date.now() + ttlMs),
      },
    });

    return { accessToken, refreshToken: raw } satisfies IssuedTokens;
  }

  /** Rotate: validate old refresh, revoke, issue new pair. Detects reuse. */
  async rotate(raw: string, ctx: { ip?: string; userAgent?: string } = {}) {
    const tokenHash = this.hash(raw);
    const current = await this.prisma.refreshToken.findUnique({ where: { tokenHash } });

    if (!current || current.expiresAt < new Date()) {
      throw new Error('REFRESH_INVALID');
    }
    if (current.revokedAt) {
      // Reuse detected — revoke entire chain for safety.
      await this.prisma.refreshToken.updateMany({
        where: { userId: current.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new Error('REFRESH_REUSE_DETECTED');
    }

    const user = await this.prisma.user.findUnique({ where: { id: current.userId } });
    if (!user) throw new Error('USER_NOT_FOUND');

    const fresh = await this.issue(user.id, user.email, ctx);

    await this.prisma.refreshToken.update({
      where: { id: current.id },
      data: { revokedAt: new Date(), replacedBy: null },
    });

    return { ...fresh, user };
  }

  async revoke(raw: string) {
    const tokenHash = this.hash(raw);
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllForUser(userId: string) {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  hash(raw: string): string {
    return createHash('sha256').update(raw).digest('hex');
  }

  /** Parses "15m", "30d", "12h", "60s" into milliseconds. */
  private parseDurationMs(s: string): number {
    const m = /^(\d+)\s*([smhd])$/.exec(s.trim());
    if (!m) throw new Error(`Bad duration: ${s}`);
    const n = Number(m[1]);
    const unit = m[2];
    const mult = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 }[unit as 's' | 'm' | 'h' | 'd']!;
    return n * mult;
  }
}
