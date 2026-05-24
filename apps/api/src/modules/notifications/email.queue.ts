import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { BullModule } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { Job, Queue } from 'bullmq';
import { MailService } from './mail.service';

export const EMAIL_QUEUE = 'emails';

export interface EmailJob {
  to: string;
  subject: string;
  html: string;
}

@Injectable()
export class EmailQueueProducer {
  constructor(@InjectQueue(EMAIL_QUEUE) private readonly queue: Queue<EmailJob>) {}

  enqueue(job: EmailJob, opts?: { delaySec?: number }) {
    return this.queue.add('send', job, {
      attempts: 5,
      backoff: { type: 'exponential', delay: 30_000 },
      removeOnComplete: 500,
      removeOnFail: 1000,
      delay: opts?.delaySec ? opts.delaySec * 1000 : undefined,
    });
  }
}

@Processor(EMAIL_QUEUE)
export class EmailQueueWorker extends WorkerHost {
  private readonly logger = new Logger(EmailQueueWorker.name);

  constructor(private readonly mail: MailService) {
    super();
  }

  async process(job: Job<EmailJob>): Promise<void> {
    this.logger.debug(`sending email job ${job.id} → ${job.data.to}`);
    await this.mail.send(job.data);
  }
}

export const EmailQueueRegistration = BullModule.registerQueue({ name: EMAIL_QUEUE });
