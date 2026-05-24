import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UsePipes,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { taxRateCreateDto, taxRateUpdateDto } from '@quotemate/shared-schemas';
import { z } from 'zod';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { TaxesService } from './taxes.service';

@ApiTags('taxes')
@ApiBearerAuth()
@Controller('tax-rates')
export class TaxesController {
  constructor(private readonly taxes: TaxesService) {}

  @Get()
  list(@Query('includeArchived') includeArchived?: string) {
    return this.taxes.list(includeArchived === 'true');
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.ACCOUNTANT)
  @Post()
  @UsePipes(new ZodValidationPipe(taxRateCreateDto))
  create(@CurrentUser() user: AuthUser, @Body() dto: z.infer<typeof taxRateCreateDto>) {
    return this.taxes.create(user.orgId!, dto);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.ACCOUNTANT)
  @Patch(':id')
  @UsePipes(new ZodValidationPipe(taxRateUpdateDto))
  update(@Param('id') id: string, @Body() dto: z.infer<typeof taxRateUpdateDto>) {
    return this.taxes.update(id, dto);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.ACCOUNTANT)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  archive(@Param('id') id: string) {
    return this.taxes.archive(id);
  }
}
