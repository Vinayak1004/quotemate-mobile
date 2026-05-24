import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { TokenService } from '../auth/token.service';
import { MailService } from '../notifications/mail.service';
import { AppConfig } from '../../config/configuration';
import { MembershipStatus, Role } from '@prisma/client';

export interface CreateOrgInput {
  name: string;
  country: string;
  currency: string;
  timezone?: string;
}

export interface UpdateOrgInput {
  name?: string;
  country?: string;
  currency?: string;
  timezone?: string;
  fiscalYearStart?: number;
}

@Injectable()
export class OrganizationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly mail: MailService,
    private readonly config: AppConfig,
  ) {}

  async listMine(userId: string) {
    return this.prisma.organization.findMany({
      where: { memberships: { some: { userId, status: 'ACTIVE' } } },
      include: {
        memberships: { where: { userId }, select: { role: true } },
        subscription: { select: { planId: true, status: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async getOne(orgId: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id: orgId },
      include: { businessProfile: true, subscription: true },
    });
    if (!org) throw new NotFoundException();
    return org;
  }

  async create(userId: string, input: CreateOrgInput) {
    const slug = await this.uniqueSlug(input.name);
    return this.prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: {
          name: input.name,
          slug,
          country: input.country,
          currency: input.currency,
          timezone: input.timezone ?? 'UTC',
          businessProfile: { create: { legalName: input.name, country: input.country } },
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
          memberships: {
            create: { userId, role: Role.OWNER, status: MembershipStatus.ACTIVE },
          },
        },
      });
      return org;
    });
  }

  async update(orgId: string, input: UpdateOrgInput) {
    return this.prisma.organization.update({
      where: { id: orgId },
      data: input,
    });
  }

  // ─── Members ─────────────────────────────────────────────
  async listMembers(orgId: string) {
    return this.prisma.membership.findMany({
      where: { orgId },
      include: { user: { select: { id: true, email: true, fullName: true, avatarUrl: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  async updateMemberRole(orgId: string, membershipId: string, role: Role, actorUserId: string) {
    const target = await this.prisma.membership.findFirst({ where: { id: membershipId, orgId } });
    if (!target) throw new NotFoundException();
    if (target.role === Role.OWNER && role !== Role.OWNER) {
      // Don't demote the last owner.
      const owners = await this.prisma.membership.count({
        where: { orgId, role: Role.OWNER, status: 'ACTIVE' },
      });
      if (owners <= 1) throw new BadRequestException({ code: 'LAST_OWNER' });
    }
    if (target.userId === actorUserId && role !== Role.OWNER) {
      throw new ForbiddenException({ code: 'CANNOT_DEMOTE_SELF' });
    }
    return this.prisma.membership.update({ where: { id: membershipId }, data: { role } });
  }

  async removeMember(orgId: string, membershipId: string, actorUserId: string) {
    const target = await this.prisma.membership.findFirst({ where: { id: membershipId, orgId } });
    if (!target) throw new NotFoundException();
    if (target.userId === actorUserId) {
      throw new ForbiddenException({ code: 'CANNOT_REMOVE_SELF' });
    }
    if (target.role === Role.OWNER) {
      const owners = await this.prisma.membership.count({
        where: { orgId, role: Role.OWNER, status: 'ACTIVE' },
      });
      if (owners <= 1) throw new BadRequestException({ code: 'LAST_OWNER' });
    }
    await this.prisma.membership.delete({ where: { id: membershipId } });
  }

  // ─── Invitations ─────────────────────────────────────────
  async invite(orgId: string, inviterUserId: string, email: string, role: Role) {
    const existingMember = await this.prisma.membership.findFirst({
      where: { orgId, user: { email } },
    });
    if (existingMember) throw new ConflictException({ code: 'ALREADY_MEMBER' });

    const raw = randomBytes(32).toString('base64url');
    const tokenHash = this.tokens.hash(raw);

    const invite = await this.prisma.invitation.create({
      data: {
        orgId,
        email,
        role,
        tokenHash,
        invitedById: inviterUserId,
        expiresAt: new Date(Date.now() + 7 * 86_400_000),
      },
      include: {
        org: { select: { name: true } },
        invitedBy: { select: { fullName: true } },
      },
    });

    const link = `${this.config.appUrl}/invitations/${raw}`;
    await this.mail.sendInvitation(email, invite.org.name, invite.invitedBy.fullName, link);

    return { id: invite.id, email: invite.email, role: invite.role, expiresAt: invite.expiresAt };
  }

  async accept(rawToken: string, userId: string) {
    const tokenHash = this.tokens.hash(rawToken);
    const invite = await this.prisma.invitation.findUnique({ where: { tokenHash } });
    if (!invite || invite.acceptedAt || invite.expiresAt < new Date()) {
      throw new BadRequestException({ code: 'INVITATION_INVALID' });
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.email.toLowerCase() !== invite.email.toLowerCase()) {
      throw new ForbiddenException({ code: 'EMAIL_MISMATCH' });
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.membership.findUnique({
        where: { userId_orgId: { userId, orgId: invite.orgId } },
      });
      const membership = existing
        ? await tx.membership.update({
            where: { id: existing.id },
            data: { status: MembershipStatus.ACTIVE, role: invite.role },
          })
        : await tx.membership.create({
            data: {
              userId,
              orgId: invite.orgId,
              role: invite.role,
              status: MembershipStatus.ACTIVE,
            },
          });
      await tx.invitation.update({ where: { id: invite.id }, data: { acceptedAt: new Date() } });
      return membership;
    });
  }

  // ─── helpers ─────────────────────────────────────────────
  private async uniqueSlug(name: string): Promise<string> {
    const base =
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40) || 'workspace';
    let attempt = base;
    let n = 0;
    while (await this.prisma.organization.findUnique({ where: { slug: attempt } })) {
      n += 1;
      attempt = `${base}-${n}`;
      if (n > 50) attempt = `${base}-${Date.now().toString(36)}`;
    }
    return attempt;
  }
}
