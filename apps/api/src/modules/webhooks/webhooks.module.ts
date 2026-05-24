import { Module } from '@nestjs/common';
import { StripeWebhookController } from './stripe.webhook.controller';
import { BillingModule } from '../billing/billing.module';

@Module({
  imports: [BillingModule],
  controllers: [StripeWebhookController],
})
export class WebhooksModule {}
