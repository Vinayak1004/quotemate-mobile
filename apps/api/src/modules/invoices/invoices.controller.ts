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
import { Role, InvoiceStatus } from '@prisma/client';
import type { Response } from 'express';
import { z } from 'zod';
import { invoiceCreateDto, invoiceUpdateDto } from '@quotemate/shared-schemas';
import { Public, Roles } from '../../common/decorators/roles.decorator';
import { SkipOrgContext } from '../../common/guards/org-context.guard';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { InvoicesService } from './invoices.service';
import { PdfRenderService } from '../documents/pdf-render.service';

@ApiTags('invoices')
@ApiBearerAuth()
@Controller('invoices')
export class InvoicesController {
  constructor(
    private readonly invoices: InvoicesService,
    private readonly pdf: PdfRenderService,
  ) {}

  @Get()
  list(
    @Query('status') status?: InvoiceStatus,
    @Query('clientId') clientId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('overdueOnly') overdueOnly?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    return this.invoices.list({
      status,
      clientId,
      from,
      to,
      overdueOnly: overdueOnly === 'true',
      cursor,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get(':id')
  getOne(@Param('id') id: string) {
    return this.invoices.getOne(id);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.SALES, Role.ACCOUNTANT)
  @Post()
  @UsePipes(new ZodValidationPipe(invoiceCreateDto))
  create(@CurrentUser() user: AuthUser, @Body() dto: z.infer<typeof invoiceCreateDto>) {
    return this.invoices.create(user.orgId!, user.id, dto);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.SALES, Role.ACCOUNTANT)
  @Patch(':id')
  @UsePipes(new ZodValidationPipe(invoiceUpdateDto))
  update(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: z.infer<typeof invoiceUpdateDto>,
  ) {
    return this.invoices.update(id, user.id, dto);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.SALES, Role.ACCOUNTANT)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(@Param('id') id: string) {
    return this.invoices.delete(id);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.SALES)
  @Post(':id/send')
  send(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.invoices.transition(id, 'SENT', user.id);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.ACCOUNTANT)
  @Post(':id/void')
  void(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.invoices.transition(id, 'VOID', user.id);
  }

  @Get(':id/pdf')
  async getPdf(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) res: Response,
    @Query('templateId') templateId?: string,
  ) {
    const inv = await this.invoices.getOne(id);
    const rendered = await this.pdf.render(user.orgId!, {
      refType: 'INVOICE',
      refId: id,
      templateId,
      data: {
        title: 'Invoice',
        business: { legalName: inv.client.name },
        client: {
          name: inv.client.name,
          email: inv.client.email,
          taxId: inv.client.taxId,
          billingAddress: inv.client.billingAddress,
        },
        document: {
          number: inv.number,
          issueDate: inv.issueDate,
          dueDate: inv.dueDate,
          currency: inv.currency,
          subtotal: inv.subtotal,
          discountTotal: inv.discountTotal,
          taxTotal: inv.taxTotal,
          grandTotal: inv.grandTotal,
          notes: inv.notes,
          termsConditions: inv.termsConditions,
          items: inv.items,
        },
      },
    });
    res.redirect(302, rendered.signedUrl);
  }
}

@ApiTags('public')
@Controller('public/invoices')
export class PublicInvoicesController {
  constructor(private readonly invoices: InvoicesService) {}

  @Public()
  @SkipOrgContext()
  @Get(':token')
  view(@Param('token') token: string) {
    return this.invoices.getPublic(token);
  }
}
