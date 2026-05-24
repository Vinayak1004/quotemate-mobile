import { Body, Controller, Get, HttpCode, HttpStatus, Patch, Post, UsePipes } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator';
import { SkipOrgContext } from '../../common/guards/org-context.guard';
import { UsersService } from './users.service';

const updateProfileDto = z.object({
  fullName: z.string().min(2).max(120).optional(),
  avatarUrl: z.string().url().nullable().optional(),
});

const changePasswordDto = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

@ApiTags('users')
@ApiBearerAuth()
@SkipOrgContext()
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.users.getMe(user.id);
  }

  @Patch('me')
  @UsePipes(new ZodValidationPipe(updateProfileDto))
  updateMe(@CurrentUser() user: AuthUser, @Body() dto: z.infer<typeof updateProfileDto>) {
    return this.users.updateProfile(user.id, dto);
  }

  @Post('me/change-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(new ZodValidationPipe(changePasswordDto))
  changePassword(
    @CurrentUser() user: AuthUser,
    @Body() dto: z.infer<typeof changePasswordDto>,
  ) {
    return this.users.changePassword(user.id, dto);
  }
}
