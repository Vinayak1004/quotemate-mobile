import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { BullModule } from '@nestjs/bullmq';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Job, Queue } from 'bullmq';
import { PrismaService } from '../../prisma/prisma.service';
import { InvoicesService } from '../invoices/invoices.service';
import { EmailQueueProducer } from './email.queue';
import { NotificationsService } from './notifications.service';
import { AppConfig } from '../../config/configuration';

export const REMINDERS_QUEUE = 'reminders';

/**
 * Repeatable jobs:
 *   • overdue-sweep   — every 1 hour
 *   • payment-reminders — every 6 hours
 *
 * Workers are co-located with the API for now; they could move to a
 * standalone worker process in production by pointing a separate
 * `nestjs-bullmq` consumer at the same Redis URL.
 */
@Injectable()
export class RemindersScheduler implements OnModuleInit {
  private readonly logger = new Logger(RemindersScheduler.name);

  constructor(@InjectQueue(REMINDERS_QUEUE) private readonly queue: Queue) {}

  async onModuleInit() {
    // Avoid duplicate repeatables on hot-reload.
    const existing = await this.queue.getRepeatableJobs();
    for (const r of existing) {
      await this.queue.removeRepeatableByKey(r.key);
    }

    await this.queue.add(
      'overdue-sweep',
      {},
      { repeat: { pattern: '0 * * * *' }, removeOnComplete: 100, removeOnFail: 50 },
    );
    await this.queue.add(
      'payment-reminders',
      {},
      { repeat: { pattern: '0 */6 * * *' }, removeOnComplete: 100, removeOnFail: 50 },
    );
    this.logger.log('scheduled overdue-sweep (hourly) and payment-reminders (6h)');
  }
}

@Processor(REMINDERS_QUEUE)
export class RemindersWorker extends WorkerHost {
  private readonly logger = new Logger(RemindersWorker.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly invoices: InvoicesService,
    private readonly emails: EmailQueueProducer,
    private readonly notifications: NotificationsService,
    private readonly config: AppConfig,
  ) {
    super();
  }

  async process(job: Job): Promise<void> {
    if (job.name === 'overdue-sweep') {
      const result = await this.invoices.sweepOverdue();
      this.logger.log(`overdue-sweep: ${result.count} invoices transitioned`);
      return;
    }

    if (job.name === 'payment-reminders') {
      await this.sendPaymentReminders();
      return;
    }
  }

  /**
   * For every invoice that is OVERDUE or due within 3 days, send a reminder
   * email to the billing contact AND an in-app notification to the org owner.
   * We rate-limit: at most one reminder per invoice per day, tracked via an
   * InvoiceEvent of type REMINDER_SENT.
   */
  private async sendPaymentReminders() {
    const horizon = new Date(Date.now() + 3 * 86_400_000);
    const oneDayAgo = new Date(Date.now() - 86_400_000);

    const invoices = await this.prisma.invoice.findMany({
      where: {
        status: { in: ['SENT', 'PARTIAL', 'OVERDUE'] },
        dueDate: { lte: horizon },
        events: { none: { type: 'REMINDER_SENT', createdAt: { gte: oneDayAgo } } },
      },
      include: { client: true, org: { include: { businessProfile: true } } },
      take: 200,
    });

    for (const inv of invoices) {
      if (!inv.client.email) continue;
      const due = Number(inv.grandTotal) - Number(inv.amountPaid);
      const overdueDays = Math.max(
        0,
        Math.floor((Date.now() - inv.dueDate.getTime()) / 86_400_000),
      );
      const subject =
        overdueDays > 0
          ? `Reminder: invoice ${inv.number} is ${overdueDays} day(s) overdue`
          : `Reminder: invoice ${inv.number} is due soon`;

      await this.emails.enqueue({
        to: inv.client.email,
        subject,
        html: `
          <p>Hi ${escape(inv.client.name)},</p>
          <p>This is a friendly reminder that invoice <strong>${inv.number}</strong> for
             <strong>${formatMoney(due, inv.currency)}</strong>
             is ${overdueDays > 0 ? `${overdueDays} day(s) overdue` : 'due shortly'}.</p>
          ${inv.publicAccessToken
            ? `<p>View it here: <a href="${this.config.appUrl}/p/invoice/${inv.publicAccessToken}">${this.config.appUrl}/p/invoice/${inv.publicAccessToken}</a></p>`
            : ''}
          <p>Thanks,<br/>${escape(inv.org.businessProfile?.legalName ?? inv.org.name)}</p>
        `,
      });

      await this.prisma.invoiceEvent.create({
        data: { invoiceId: inv.id, type: 'REMINDER_SENT', meta: { overdueDays } },
      });

      // Notify the owner in-app.
      const owner = await this.prisma.membership.findFirst({
        where: { orgId: inv.orgId, role: 'OWNER', status: 'ACTIVE' },
      });
      if (owner) {
        await this.notifications.create({
          orgId: inv.orgId,
          userId: owner.userId,
          type: 'INVOICE_REMINDER',
          title: `Reminder sent for ${inv.number}`,
          body: `${inv.client.name} · ${formatMoney(due, inv.currency)}`,
          link: `/invoices/${inv.id}`,
        });
      }
    }

    this.logger.log(`payment-reminders: ${invoices.length} reminders sent`);
  }
}

function escape(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]!));
}
function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
}

export const RemindersQueueRegistration = BullModule.registerQueue({ name: REMINDERS_QUEUE });
