import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Res,
  UsePipes,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { paymentCreateDto } from '@quotemate/shared-schemas';
import { z } from 'zod';
import type { Response } from 'express';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { PaymentsService } from './payments.service';
import { PdfRenderService } from '../documents/pdf-render.service';

@ApiTags('payments')
@ApiBearerAuth()
@Controller('payments')
export class PaymentsController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly pdf: PdfRenderService,
  ) {}

  @Get()
  list(
    @Query('invoiceId') invoiceId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.payments.list({ invoiceId, from, to });
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.ACCOUNTANT, Role.SALES)
  @Post()
  @UsePipes(new ZodValidationPipe(paymentCreateDto))
  create(@CurrentUser() user: AuthUser, @Body() dto: z.infer<typeof paymentCreateDto>) {
    return this.payments.create(user.orgId!, user.id, dto);
  }

  @Get(':id/receipt')
  async getReceiptPdf(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) res: Response,
    @Query('templateId') templateId?: string,
  ) {
    const p = await this.payments.getOne(id);
    const balance = Number(p.invoice.grandTotal) - Number(p.invoice.amountPaid);
    const rendered = await this.pdf.render(user.orgId!, {
      refType: 'RECEIPT',
      refId: id,
      templateId: templateId ?? 'receipt',
      data: {
        title: 'Receipt',
        business: { legalName: p.invoice.client.name },
        client: {
          name: p.invoice.client.name,
          email: p.invoice.client.email,
        },
        document: {
          number: id.slice(0, 8).toUpperCase(),
          paidAt: p.paidAt,
          amount: p.amount,
          currency: p.currency,
          method: p.method,
          reference: p.reference,
          notes: p.notes,
          invoiceNumber: p.invoice.number,
          invoiceTotal: p.invoice.grandTotal,
          invoiceBalance: balance > 0 ? balance.toFixed(2) : null,
        },
      },
    });
    res.redirect(302, rendered.signedUrl);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.ACCOUNTANT)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.payments.remove(id, user.id);
  }
}
