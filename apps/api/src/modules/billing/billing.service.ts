import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type Stripe from 'stripe';
import { PrismaService } from '../../prisma/prisma.service';
import { AppConfig } from '../../config/configuration';
import { StripeService } from './stripe.service';

@Injectable()
export class BillingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stripe: StripeService,
    private readonly config: AppConfig,
  ) {}

  async listPlans(): Promise<unknown[]> {
    return this.prisma.plan.findMany({
      where: { isPublic: true },
      orderBy: { sortOrder: 'asc' },
    });
  }

  async getSubscription(orgId: string): Promise<unknown> {
    return this.prisma.subscription.findUnique({
      where: { orgId },
      include: { plan: true },
    });
  }

  async startCheckout(orgId: string, planId: string, cycle: 'monthly' | 'yearly') {
    const [plan, org, sub] = await Promise.all([
      this.prisma.plan.findUnique({ where: { id: planId } }),
      this.prisma.organization.findUnique({ where: { id: orgId }, include: { businessProfile: true } }),
      this.prisma.subscription.findUnique({ where: { orgId } }),
    ]);
    if (!plan || !org) throw new NotFoundException();

    const priceId = cycle === 'yearly' ? plan.stripePriceYearly : plan.stripePriceMonthly;
    if (!priceId) throw new BadRequestException({ code: 'PRICE_NOT_CONFIGURED' });

    const customerId = await this.stripe.ensureCustomer({
      existingCustomerId: sub?.providerCustomerId ?? null,
      email: org.businessProfile?.email ?? `billing+${org.slug}@quotemate.app`,
      name: org.businessProfile?.legalName ?? org.name,
      orgId: org.id,
    });

    if (!sub?.providerCustomerId) {
      // Persist the customer id so we don't recreate it on the next call.
      await this.prisma.subscription.upsert({
        where: { orgId: org.id },
        update: { providerCustomerId: customerId },
        create: {
          orgId: org.id,
          planId: 'free',
          status: 'INCOMPLETE',
          providerCustomerId: customerId,
          currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000),
        },
      });
    }

    const session = await this.stripe.createCheckoutSession({
      customerId,
      priceId,
      successUrl: `${this.config.appUrl}/billing?session={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${this.config.appUrl}/billing?canceled=1`,
      orgId: org.id,
    });
    return { url: session.url };
  }

  async openPortal(orgId: string) {
    const sub = await this.prisma.subscription.findUnique({ where: { orgId } });
    if (!sub?.providerCustomerId) throw new BadRequestException({ code: 'NO_CUSTOMER' });
    const session = await this.stripe.createPortalSession({
      customerId: sub.providerCustomerId,
      returnUrl: `${this.config.appUrl}/billing`,
    });
    return { url: session.url };
  }

  /**
   * Reconcile Subscription with what Stripe says. Called from the webhook
   * handler on subscription / invoice events.
   */
  async syncSubscriptionFromStripe(stripeSub: Stripe.Subscription) {
    const orgId = (stripeSub.metadata?.orgId as string | undefined) ?? null;
    if (!orgId) return;

    // Map Stripe price → our planId by looking it up.
    const priceId = stripeSub.items.data[0]?.price.id;
    const plan = priceId
      ? await this.prisma.plan.findFirst({
          where: {
            OR: [{ stripePriceMonthly: priceId }, { stripePriceYearly: priceId }],
          },
        })
      : null;
    if (!plan) return;

    const status =
      {
        active: 'ACTIVE',
        trialing: 'TRIALING',
        past_due: 'PAST_DUE',
        canceled: 'CANCELED',
        incomplete: 'INCOMPLETE',
        incomplete_expired: 'CANCELED',
        unpaid: 'PAST_DUE',
        paused: 'PAST_DUE',
      }[stripeSub.status] ?? 'INCOMPLETE';

    await this.prisma.subscription.update({
      where: { orgId },
      data: {
        planId: plan.id,
        status,
        providerSubId: stripeSub.id,
        currentPeriodEnd: new Date(stripeSub.current_period_end * 1000),
        cancelAt: stripeSub.cancel_at ? new Date(stripeSub.cancel_at * 1000) : null,
        trialEndsAt: stripeSub.trial_end ? new Date(stripeSub.trial_end * 1000) : null,
      },
    });
  }
}
