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
import { productCreateDto, productUpdateDto } from '@quotemate/shared-schemas';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ProductsService } from './products.service';

const importDto = z.object({
  items: z.array(productCreateDto).min(1).max(2000),
});

@ApiTags('products')
@ApiBearerAuth()
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  list(
    @Query('q') q?: string,
    @Query('category') category?: string,
    @Query('includeArchived') includeArchived?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    return this.products.list({
      q,
      category,
      includeArchived: includeArchived === 'true',
      cursor,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get('categories')
  categories() {
    return this.products.listCategories();
  }

  @Get(':id')
  getOne(@Param('id') id: string) {
    return this.products.getOne(id);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.SALES, Role.ACCOUNTANT)
  @Post()
  @UsePipes(new ZodValidationPipe(productCreateDto))
  create(@CurrentUser() user: AuthUser, @Body() dto: z.infer<typeof productCreateDto>) {
    return this.products.create(user.orgId!, dto);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.SALES, Role.ACCOUNTANT)
  @Patch(':id')
  @UsePipes(new ZodValidationPipe(productUpdateDto))
  update(@Param('id') id: string, @Body() dto: z.infer<typeof productUpdateDto>) {
    return this.products.update(id, dto);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.SALES, Role.ACCOUNTANT)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  archive(@Param('id') id: string) {
    return this.products.archive(id);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.ACCOUNTANT)
  @Post('import')
  @UsePipes(new ZodValidationPipe(importDto))
  import(@CurrentUser() user: AuthUser, @Body() dto: z.infer<typeof importDto>) {
    return this.products.importMany(user.orgId!, dto.items);
  }
}
