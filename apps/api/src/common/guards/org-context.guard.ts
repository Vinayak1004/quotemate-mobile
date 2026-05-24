import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service';
import { IS_PUBLIC_KEY } from '../decorators/roles.decorator';

export const SKIP_ORG_KEY = 'skipOrg';
import { SetMetadata } from '@nestjs/common';
export const SkipOrgContext = () => SetMetadata(SKIP_ORG_KEY, true);

/**
 * Resolves the tenant context: reads `X-Org-Id` (or falls back to single org),
 * verifies an active membership, and attaches { orgId, role } to req.user.
 *
 * Skipped for @Public() routes and routes flagged with @SkipOrgContext()
 * (e.g. /me, /orgs list).
 */
@Injectable()
export class OrgContextGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const skip = this.reflector.getAllAndOverride<boolean>(SKIP_ORG_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (skip || isPublic) return true;

    const req = context.switchToHttp().getRequest();
    const user = req.user;
    if (!user?.id) throw new ForbiddenException({ code: 'NO_USER' });

    const requested = (req.headers['x-org-id'] as string)?.trim();

    let membership;
    if (requested) {
      membership = await this.prisma.membership.findFirst({
        where: { userId: user.id, orgId: requested, status: 'ACTIVE' },
      });
      if (!membership) throw new ForbiddenException({ code: 'NOT_A_MEMBER' });
    } else {
      membership = await this.prisma.membership.findFirst({
        where: { userId: user.id, status: 'ACTIVE' },
        orderBy: { createdAt: 'asc' },
      });
      if (!membership) throw new ForbiddenException({ code: 'NO_ORGANIZATION' });
    }

    req.user.orgId = membership.orgId;
    req.user.role = membership.role;
    return true;
  }
}
