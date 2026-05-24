import {
  BadRequestException,
  Controller,
  Headers,
  HttpCode,
  Logger,
  Post,
  Req,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import type Stripe from 'stripe';
import { Public } from '../../common/decorators/roles.decorator';
import { SkipOrgContext } from '../../common/guards/org-context.guard';
import { StripeService } from '../billing/stripe.service';
import { BillingService } from '../billing/billing.service';

/**
 * Stripe webhooks. Signature is verified against STRIPE_WEBHOOK_SECRET; the
 * raw body is required so we can hash it. main.ts mounts a `raw` parser
 * specifically for `/v1/webhooks/stripe`.
 */
@ApiTags('webhooks')
@Public()
@SkipOrgContext()
@Controller('webhooks/stripe')
export class StripeWebhookController {
  private readonly logger = new Logger(StripeWebhookController.name);

  constructor(
    private readonly stripe: StripeService,
    private readonly billing: BillingService,
  ) {}

  @Post()
  @HttpCode(200)
  async handle(@Req() req: Request, @Headers('stripe-signature') signature: string) {
    if (!signature) throw new BadRequestException('Missing stripe-signature');

    let event: Stripe.Event;
    try {
      event = this.stripe.constructEvent(req.body as Buffer, signature);
    } catch (e) {
      this.logger.warn(`signature verification failed: ${(e as Error).message}`);
      throw new BadRequestException('Invalid signature');
    }

    this.logger.debug(`stripe event: ${event.type} ${event.id}`);

    switch (event.type) {
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
        await this.billing.syncSubscriptionFromStripe(event.data.object as Stripe.Subscription);
        break;

      case 'invoice.paid':
      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        const subId = invoice.subscription as string | null;
        if (subId) {
          const sub = await this.stripe.get().subscriptions.retrieve(subId);
          await this.billing.syncSubscriptionFromStripe(sub);
        }
        break;
      }

      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.subscription) {
          const sub = await this.stripe
            .get()
            .subscriptions.retrieve(session.subscription as string);
          await this.billing.syncSubscriptionFromStripe(sub);
        }
        break;
      }

      default:
        // Acknowledge other events so Stripe doesn't retry them.
        break;
    }

    return { received: true };
  }
}
