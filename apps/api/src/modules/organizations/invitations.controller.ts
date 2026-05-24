import { Controller, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator';
import { SkipOrgContext } from '../../common/guards/org-context.guard';
import { OrganizationsService } from './organizations.service';

@ApiTags('organizations')
@ApiBearerAuth()
@SkipOrgContext()
@Controller('invitations')
export class InvitationsController {
  constructor(private readonly orgs: OrganizationsService) {}

  @Post(':token/accept')
  accept(@Param('token') token: string, @CurrentUser() user: AuthUser) {
    return this.orgs.accept(token, user.id);
  }
}
