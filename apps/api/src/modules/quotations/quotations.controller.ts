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
  Res,
  UsePipes,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role, QuotationStatus } from '@prisma/client';
import type { Response } from 'express';
import { z } from 'zod';
import { quotationCreateDto, quotationUpdateDto } from '@quotemate/shared-schemas';
import { Public, Roles } from '../../common/decorators/roles.decorator';
import { SkipOrgContext } from '../../common/guards/org-context.guard';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { QuotationsService } from './quotations.service';
import { PdfRenderService } from '../documents/pdf-render.service';

const convertDto = z.object({ dueInDays: z.number().int().min(1).max(365).default(14) });

@ApiTags('quotations')
@ApiBearerAuth()
@Controller('quotations')
export class QuotationsController {
  constructor(
    private readonly quotations: QuotationsService,
    private readonly pdf: PdfRenderService,
  ) {}

  @Get()
  list(
    @Query('status') status?: QuotationStatus,
    @Query('clientId') clientId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    return this.quotations.list({
      status,
      clientId,
      from,
      to,
      cursor,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get(':id')
  getOne(@Param('id') id: string) {
    return this.quotations.getOne(id);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.SALES, Role.ACCOUNTANT)
  @Post()
  @UsePipes(new ZodValidationPipe(quotationCreateDto))
  create(@CurrentUser() user: AuthUser, @Body() dto: z.infer<typeof quotationCreateDto>) {
    return this.quotations.create(user.orgId!, user.id, dto);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.SALES, Role.ACCOUNTANT)
  @Patch(':id')
  @UsePipes(new ZodValidationPipe(quotationUpdateDto))
  update(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: z.infer<typeof quotationUpdateDto>,
  ) {
    return this.quotations.update(id, user.id, dto);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.SALES, Role.ACCOUNTANT)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(@Param('id') id: string) {
    return this.quotations.delete(id);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.SALES, Role.ACCOUNTANT)
  @Post(':id/duplicate')
  duplicate(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.quotations.duplicate(id, user.orgId!, user.id);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.SALES)
  @Post(':id/send')
  send(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.quotations.transition(id, 'SENT', user.id);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.SALES)
  @Post(':id/accept')
  accept(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.quotations.transition(id, 'ACCEPTED', user.id);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.SALES)
  @Post(':id/reject')
  reject(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.quotations.transition(id, 'REJECTED', user.id);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.SALES, Role.ACCOUNTANT)
  @Post(':id/convert-to-invoice')
  @UsePipes(new ZodValidationPipe(convertDto))
  convert(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: z.infer<typeof convertDto>,
  ) {
    return this.quotations.convertToInvoice(id, user.orgId!, user.id, dto.dueInDays);
  }

  @Get(':id/pdf')
  async getPdf(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) res: Response,
    @Query('templateId') templateId?: string,
  ) {
    const q = await this.quotations.getOne(id);
    const rendered = await this.pdf.render(user.orgId!, {
      refType: 'QUOTATION',
      refId: id,
      templateId,
      data: this.toPdfPayload(q),
    });
    res.redirect(302, rendered.signedUrl);
  }

  private toPdfPayload(q: Awaited<ReturnType<QuotationsService['getOne']>>) {
    return {
      title: 'Quotation',
      business: { legalName: q.client.name }, // Real business profile join happens in template helper later.
      client: {
        name: q.client.name,
        email: q.client.email,
        taxId: q.client.taxId,
        billingAddress: q.client.billingAddress,
      },
      document: {
        number: q.number,
        issueDate: q.issueDate,
        validUntil: q.validUntil,
        currency: q.currency,
        subtotal: q.subtotal,
        discountTotal: q.discountTotal,
        taxTotal: q.taxTotal,
        grandTotal: q.grandTotal,
        notes: q.notes,
        termsConditions: q.termsConditions,
        items: q.items,
      },
    };
  }
}

@ApiTags('public')
@Controller('public/quotations')
export class PublicQuotationsController {
  constructor(private readonly quotations: QuotationsService) {}

  @Public()
  @SkipOrgContext()
  @Get(':token')
  view(@Param('token') token: string) {
    return this.quotations.getPublic(token);
  }
}
