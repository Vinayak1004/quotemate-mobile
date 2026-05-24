import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  UsePipes,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { z } from 'zod';
import {
  orgCreateDto,
  orgUpdateDto,
  inviteMemberDto,
} from '@quotemate/shared-schemas';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { SkipOrgContext } from '../../common/guards/org-context.guard';
import { OrganizationsService } from './organizations.service';

@ApiTags('organizations')
@ApiBearerAuth()
@Controller('orgs')
export class OrganizationsController {
  constructor(private readonly orgs: OrganizationsService) {}

  // ─── My orgs (no specific tenant context) ─────────────────
  @SkipOrgContext()
  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.orgs.listMine(user.id);
  }

  @SkipOrgContext()
  @Post()
  @UsePipes(new ZodValidationPipe(orgCreateDto))
  create(@CurrentUser() user: AuthUser, @Body() dto: z.infer<typeof orgCreateDto>) {
    return this.orgs.create(user.id, dto);
  }

  // ─── Specific org ────────────────────────────────────────
  @Get(':id')
  get(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    if (user.orgId !== id) throw new ForbiddenException();
    return this.orgs.getOne(id);
  }

  @Patch(':id')
  @Roles(Role.OWNER, Role.ADMIN)
  @UsePipes(new ZodValidationPipe(orgUpdateDto))
  update(
    @Param('id') id: string,
    @Body() dto: z.infer<typeof orgUpdateDto>,
    @CurrentUser() user: AuthUser,
  ) {
    if (user.orgId !== id) throw new ForbiddenException();
    return this.orgs.update(id, dto);
  }

  // ─── Members ─────────────────────────────────────────────
  @Get(':id/members')
  listMembers(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    if (user.orgId !== id) throw new ForbiddenException();
    return this.orgs.listMembers(id);
  }

  @Patch(':id/members/:memberId')
  @Roles(Role.OWNER, Role.ADMIN)
  updateRole(
    @Param('id') id: string,
    @Param('memberId') memberId: string,
    @Body() body: { role: Role },
    @CurrentUser() user: AuthUser,
  ) {
    if (user.orgId !== id) throw new ForbiddenException();
    return this.orgs.updateMemberRole(id, memberId, body.role, user.id);
  }

  @Delete(':id/members/:memberId')
  @Roles(Role.OWNER, Role.ADMIN)
  removeMember(
    @Param('id') id: string,
    @Param('memberId') memberId: string,
    @CurrentUser() user: AuthUser,
  ) {
    if (user.orgId !== id) throw new ForbiddenException();
    return this.orgs.removeMember(id, memberId, user.id);
  }

  // ─── Invitations ─────────────────────────────────────────
  @Post(':id/invitations')
  @Roles(Role.OWNER, Role.ADMIN)
  @UsePipes(new ZodValidationPipe(inviteMemberDto))
  invite(
    @Param('id') id: string,
    @Body() dto: z.infer<typeof inviteMemberDto>,
    @CurrentUser() user: AuthUser,
  ) {
    if (user.orgId !== id) throw new ForbiddenException();
    return this.orgs.invite(id, user.id, dto.email, dto.role);
  }
}
