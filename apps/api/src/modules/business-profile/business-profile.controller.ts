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
  Put,
  UsePipes,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { z } from 'zod';
import { businessProfileDto } from '@quotemate/shared-schemas';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { BusinessProfileService } from './business-profile.service';

const bankAccountDto = z.object({
  accountName: z.string().min(1).max(120),
  accountNumber: z.string().min(1).max(64),
  iban: z.string().max(64).optional(),
  swift: z.string().max(32).optional(),
  bankName: z.string().min(1).max(120),
  bankAddress: z.string().max(400).optional(),
  isDefault: z.boolean().optional(),
});
const bankAccountUpdateDto = bankAccountDto.partial();

@ApiTags('business-profile')
@ApiBearerAuth()
@Controller('business-profile')
export class BusinessProfileController {
  constructor(private readonly profile: BusinessProfileService) {}

  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.profile.get(user.orgId!);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.ACCOUNTANT)
  @Put()
  @UsePipes(new ZodValidationPipe(businessProfileDto))
  put(@CurrentUser() user: AuthUser, @Body() dto: z.infer<typeof businessProfileDto>) {
    return this.profile.upsert(user.orgId!, dto);
  }

  // ─── Bank accounts ───────────────────────────────────────
  @Get('bank-accounts')
  listBank(@CurrentUser() user: AuthUser) {
    return this.profile.listBank(user.orgId!);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.ACCOUNTANT)
  @Post('bank-accounts')
  @UsePipes(new ZodValidationPipe(bankAccountDto))
  createBank(@CurrentUser() user: AuthUser, @Body() dto: z.infer<typeof bankAccountDto>) {
    return this.profile.createBank(user.orgId!, dto);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.ACCOUNTANT)
  @Patch('bank-accounts/:id')
  @UsePipes(new ZodValidationPipe(bankAccountUpdateDto))
  updateBank(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: z.infer<typeof bankAccountUpdateDto>,
  ) {
    return this.profile.updateBank(user.orgId!, id, dto);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.ACCOUNTANT)
  @Delete('bank-accounts/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteBank(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.profile.deleteBank(user.orgId!, id);
  }
}
