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
import { z } from 'zod';
import { clientCreateDto, clientUpdateDto } from '@quotemate/shared-schemas';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ClientsService } from './clients.service';

@ApiTags('clients')
@ApiBearerAuth()
@Controller('clients')
export class ClientsController {
  constructor(private readonly clients: ClientsService) {}

  @Get()
  list(
    @Query('q') q?: string,
    @Query('includeArchived') includeArchived?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    return this.clients.list({
      q,
      includeArchived: includeArchived === 'true',
      cursor,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get(':id')
  getOne(@Param('id') id: string) {
    return this.clients.getOne(id);
  }

  @Get(':id/timeline')
  timeline(@Param('id') id: string) {
    return this.clients.timeline(id);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.SALES, Role.ACCOUNTANT)
  @Post()
  @UsePipes(new ZodValidationPipe(clientCreateDto))
  create(@CurrentUser() user: AuthUser, @Body() dto: z.infer<typeof clientCreateDto>) {
    return this.clients.create(user.orgId!, dto);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.SALES, Role.ACCOUNTANT)
  @Patch(':id')
  @UsePipes(new ZodValidationPipe(clientUpdateDto))
  update(@Param('id') id: string, @Body() dto: z.infer<typeof clientUpdateDto>) {
    return this.clients.update(id, dto);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.SALES, Role.ACCOUNTANT)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  archive(@Param('id') id: string) {
    return this.clients.archive(id);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.SALES, Role.ACCOUNTANT)
  @Post(':id/restore')
  @HttpCode(HttpStatus.NO_CONTENT)
  restore(@Param('id') id: string) {
    return this.clients.restore(id);
  }
}
