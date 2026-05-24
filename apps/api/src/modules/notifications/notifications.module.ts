import { Global, Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { MailService } from './mail.service';
import { NotificationsService } from './notifications.service';
import { NotificationsController } from './notifications.controller';
import { EmailQueueProducer, EmailQueueWorker, EMAIL_QUEUE } from './email.queue';
import { RemindersScheduler, RemindersWorker, REMINDERS_QUEUE } from './reminders.service';
import { InvoicesModule } from '../invoices/invoices.module';

@Global()
@Module({
  imports: [
    BullModule.registerQueue({ name: EMAIL_QUEUE }, { name: REMINDERS_QUEUE }),
    InvoicesModule,
  ],
  controllers: [NotificationsController],
  providers: [
    MailService,
    NotificationsService,
    EmailQueueProducer,
    EmailQueueWorker,
    RemindersScheduler,
    RemindersWorker,
  ],
  exports: [MailService, NotificationsService, EmailQueueProducer],
})
export class NotificationsModule {}
