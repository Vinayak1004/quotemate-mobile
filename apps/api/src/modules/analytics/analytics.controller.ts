import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator';
import { AnalyticsService, type Range } from './analytics.service';

@ApiTags('analytics')
@ApiBearerAuth()
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('overview')
  overview(@CurrentUser() user: AuthUser) {
    return this.analytics.overview(user.orgId!);
  }

  @Get('revenue')
  revenue(@CurrentUser() user: AuthUser, @Query('range') range: Range = '30d') {
    return this.analytics.revenueSeries(user.orgId!, range);
  }

  @Get('top-clients')
  topClients(@CurrentUser() user: AuthUser, @Query('limit') limit?: string) {
    return this.analytics.topClients(user.orgId!, limit ? Number(limit) : 5);
  }

  @Get('top-products')
  topProducts(@CurrentUser() user: AuthUser, @Query('limit') limit?: string) {
    return this.analytics.topProducts(user.orgId!, limit ? Number(limit) : 5);
  }

  @Get('aging')
  aging(@CurrentUser() user: AuthUser) {
    return this.analytics.aging(user.orgId!);
  }

  @Get('tax-summary')
  taxSummary(
    @CurrentUser() user: AuthUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.analytics.taxSummary(user.orgId!, from, to);
  }
}
