import { Module } from '@nestjs/common';
import {
  QuotationsController,
  PublicQuotationsController,
} from './quotations.controller';
import { QuotationsService } from './quotations.service';

@Module({
  controllers: [QuotationsController, PublicQuotationsController],
  providers: [QuotationsService],
  exports: [QuotationsService],
})
export class QuotationsModule {}
