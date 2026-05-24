import { Injectable, Logger, OnModuleInit, ServiceUnavailableException } from '@nestjs/common';
import Stripe from 'stripe';
import { AppConfig } from '../../config/configuration';

@Injectable()
export class StripeService implements OnModuleInit {
  private readonly logger = new Logger(StripeService.name);
  private client: Stripe | null = null;

  constructor(private readonly config: AppConfig) {}

  onModuleInit() {
    const key = this.config.stripe.secretKey;
    if (!key) {
      this.logger.warn('STRIPE_SECRET_KEY not set — billing endpoints will 503.');
      return;
    }
    this.client = new Stripe(key, { apiVersion: '2024-09-30.acacia' as Stripe.LatestApiVersion });
  }

  get(): Stripe {
    if (!this.client) throw new ServiceUnavailableException({ code: 'STRIPE_NOT_CONFIGURED' });
    return this.client;
  }

  /** Verifies the Stripe-Signature header and returns the parsed Event. */
  constructEvent(rawBody: Buffer, signature: string): Stripe.Event {
    const secret = this.config.stripe.webhookSecret;
    if (!secret) throw new ServiceUnavailableException({ code: 'STRIPE_WEBHOOK_NOT_CONFIGURED' });
    return this.get().webhooks.constructEvent(rawBody, signature, secret);
  }

  async ensureCustomer(args: {
    existingCustomerId?: string | null;
    email: string;
    name: string;
    orgId: string;
  }): Promise<string> {
    if (args.existingCustomerId) return args.existingCustomerId;
    const customer = await this.get().customers.create({
      email: args.email,
      name: args.name,
      metadata: { orgId: args.orgId },
    });
    return customer.id;
  }

  async createCheckoutSession(args: {
    customerId: string;
    priceId: string;
    successUrl: string;
    cancelUrl: string;
    orgId: string;
  }) {
    return this.get().checkout.sessions.create({
      mode: 'subscription',
      customer: args.customerId,
      line_items: [{ price: args.priceId, quantity: 1 }],
      success_url: args.successUrl,
      cancel_url: args.cancelUrl,
      client_reference_id: args.orgId,
      allow_promotion_codes: true,
      subscription_data: { metadata: { orgId: args.orgId } },
    });
  }

  async createPortalSession(args: { customerId: string; returnUrl: string }) {
    return this.get().billingPortal.sessions.create({
      customer: args.customerId,
      return_url: args.returnUrl,
    });
  }
}
