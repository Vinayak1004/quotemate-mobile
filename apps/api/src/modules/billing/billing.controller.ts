import { Body, Controller, Get, Post, UsePipes } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { z } from 'zod';
import { Public, Roles } from '../../common/decorators/roles.decorator';
import { SkipOrgContext } from '../../common/guards/org-context.guard';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { BillingService } from './billing.service';

const checkoutDto = z.object({
  planId: z.string().min(1),
  cycle: z.enum(['monthly', 'yearly']).default('monthly'),
});

@ApiTags('billing')
@Controller()
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Public()
  @SkipOrgContext()
  @Get('plans')
  plans() {
    return this.billing.listPlans();
  }

  @ApiBearerAuth()
  @Get('subscription')
  subscription(@CurrentUser() user: AuthUser) {
    return this.billing.getSubscription(user.orgId!);
  }

  @ApiBearerAuth()
  @Roles(Role.OWNER, Role.ADMIN)
  @Post('subscription/checkout')
  @UsePipes(new ZodValidationPipe(checkoutDto))
  checkout(@CurrentUser() user: AuthUser, @Body() dto: z.infer<typeof checkoutDto>) {
    return this.billing.startCheckout(user.orgId!, dto.planId, dto.cycle);
  }

  @ApiBearerAuth()
  @Roles(Role.OWNER, Role.ADMIN)
  @Post('subscription/portal')
  portal(@CurrentUser() user: AuthUser) {
    return this.billing.openPortal(user.orgId!);
  }
}
