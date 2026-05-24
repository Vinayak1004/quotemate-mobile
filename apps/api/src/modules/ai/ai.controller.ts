import { Body, Controller, Get, Post, UsePipes } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  aiGenerateQuotationDto,
  aiProductSuggestionDto,
  aiAutofillDto,
} from '@quotemate/shared-schemas';
import { z } from 'zod';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AiService } from './ai.service';

@ApiTags('ai')
@ApiBearerAuth()
@Controller('ai')
// AI calls are expensive — clamp harder than the global throttler.
@Throttle({ default: { ttl: 60_000, limit: 10 } })
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Post('quotations/generate')
  @UsePipes(new ZodValidationPipe(aiGenerateQuotationDto))
  generate(@CurrentUser() user: AuthUser, @Body() dto: z.infer<typeof aiGenerateQuotationDto>): Promise<unknown> {
    return this.ai.generateQuotation(user.orgId!, user.id, dto);
  }

  @Post('products/suggest')
  @UsePipes(new ZodValidationPipe(aiProductSuggestionDto))
  suggest(@CurrentUser() user: AuthUser, @Body() dto: z.infer<typeof aiProductSuggestionDto>) {
    return this.ai.suggestProducts(user.orgId!, user.id, dto.query, dto.limit);
  }

  @Post('autofill')
  @UsePipes(new ZodValidationPipe(aiAutofillDto))
  autofill(@CurrentUser() user: AuthUser, @Body() dto: z.infer<typeof aiAutofillDto>) {
    return this.ai.autofill(user.orgId!, user.id, dto.kind, dto.text);
  }

  @Get('usage')
  usage(@CurrentUser() user: AuthUser) {
    return this.ai.usage(user.orgId!);
  }
}
