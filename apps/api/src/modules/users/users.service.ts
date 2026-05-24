import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import * as argon2 from 'argon2';
import { PrismaService } from '../../prisma/prisma.service';

export interface UpdateProfileInput {
  fullName?: string;
  avatarUrl?: string | null;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        memberships: {
          where: { status: 'ACTIVE' },
          include: { org: { select: { id: true, slug: true, name: true } } },
        },
      },
    });
    if (!user) throw new NotFoundException();
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl,
      emailVerifiedAt: user.emailVerifiedAt,
      orgs: user.memberships.map((m) => ({
        id: m.org.id,
        slug: m.org.slug,
        name: m.org.name,
        role: m.role,
      })),
    };
  }

  async updateProfile(userId: string, input: UpdateProfileInput) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { fullName: input.fullName, avatarUrl: input.avatarUrl ?? undefined },
      select: { id: true, fullName: true, avatarUrl: true, email: true },
    });
  }

  async changePassword(userId: string, input: ChangePasswordInput) {
    if (input.newPassword.length < 8) {
      throw new BadRequestException({ code: 'PASSWORD_TOO_SHORT' });
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException();
    const ok = await argon2.verify(user.passwordHash, input.currentPassword);
    if (!ok) throw new UnauthorizedException({ code: 'WRONG_PASSWORD' });

    const passwordHash = await argon2.hash(input.newPassword);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
      this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
  }
}
