import { EmailStatus } from '@prisma/client';
import { DelayedError, Job, Worker } from 'bullmq';
import { env } from '../config/env';
import { updateEmailDocStatus } from '../lib/elastic';
import { logger } from '../lib/logger';
import { sendWithSender } from '../lib/mailer';
import { prisma } from '../lib/prisma';
import { EMAIL_QUEUE_NAME, EmailJobData } from '../lib/queue';
import { getRedisConnectionOptions } from '../lib/redis';
import {
  computeRolloverTarget,
  getNextHourWindowStart,
  tryConsumeHourlyQuota,
} from '../modules/rateLimit/rateLimit.service';
import { notifySlackRateLimit } from '../modules/slack/slack.service';

export function createEmailWorker(): Worker<EmailJobData> {
  const connection = getRedisConnectionOptions();
  if (!connection) {
    throw new Error('REDIS_URL is required to start the email worker');
  }

  const worker = new Worker<EmailJobData>(
    EMAIL_QUEUE_NAME,
    async (job: Job<EmailJobData>, token?: string) => {
      const { emailId } = job.data;

      // 1. Atomic claim
      const claim = await prisma.email.updateMany({
        where: { id: emailId, status: EmailStatus.scheduled },
        data: { status: EmailStatus.processing, attempts: { increment: 1 } },
      });

      if (claim.count === 0) {
        return;
      }

      const email = await prisma.email.findUnique({
        where: { id: emailId },
        include: { sender: true, batch: true },
      });

      if (!email) {
        return;
      }

      const hourlyLimit = email.batch?.hourlyLimit ?? env.MAX_EMAILS_PER_HOUR_PER_SENDER;

      // 2. Hourly rate-limit check with rank-based rollover
      const quota = await tryConsumeHourlyQuota(email.senderId, hourlyLimit);
      if (!quota.allowed) {
        const targetTime = await computeRolloverTarget(
          email.senderId,
          quota.hourWindow,
          hourlyLimit
        );

        await prisma.email.update({
          where: { id: emailId },
          data: { status: EmailStatus.scheduled, scheduledAt: targetTime },
        });

        await notifySlackRateLimit({
          userId: email.userId,
          senderId: email.senderId,
          senderEmail: email.sender.email,
          limit: hourlyLimit,
          nextWindow: getNextHourWindowStart(),
          hourWindow: quota.hourWindow,
        });

        await job.moveToDelayed(targetTime.getTime(), token);
        logger.info({ emailId, targetTime: targetTime.toISOString() }, 'Rescheduled due to hourly limit');
        throw new DelayedError();
      }

      // 3. Send via Nodemailer
      // Delivery is at-least-once: a crash between SMTP success and the DB update can cause one re-send after reconcile.
      try {
        const { previewUrl } = await sendWithSender(
          email.sender,
          email.to,
          email.subject,
          email.body
        );
        const sentAt = new Date();

        // 4. Update Postgres first, then ES (best-effort), then log
        await prisma.email.update({
          where: { id: emailId },
          data: { status: EmailStatus.sent, sentAt, previewUrl, error: null },
        });

        await updateEmailDocStatus(emailId, {
          status: EmailStatus.sent,
          sentAt: sentAt.toISOString(),
        });

        logger.info({ emailId, to: email.to, previewUrl }, 'Email sent');
      } catch (err) {
        const message = err instanceof Error ? err.message : 'SMTP send failed';
        const maxAttempts = job.opts.attempts ?? 3;
        const isFinalAttempt = job.attemptsMade + 1 >= maxAttempts;

        if (isFinalAttempt) {
          await prisma.email.update({
            where: { id: emailId },
            data: { status: EmailStatus.failed, error: message },
          });
          await updateEmailDocStatus(emailId, { status: EmailStatus.failed });
          logger.error({ emailId, error: message }, 'Email permanently failed');
        } else {
          await prisma.email.update({
            where: { id: emailId },
            data: { status: EmailStatus.scheduled, error: message },
          });
        }

        throw err;
      }
    },
    {
      connection,
      concurrency: env.WORKER_CONCURRENCY,
      limiter: {
        max: 1,
        duration: env.MIN_DELAY_BETWEEN_EMAILS_MS,
      },
    }
  );

  worker.on('stalled', async (jobId) => {
    await prisma.email
      .updateMany({
        where: { id: jobId, status: EmailStatus.processing },
        data: { status: EmailStatus.scheduled },
      })
      .catch((err) => logger.warn({ err, jobId }, 'Failed to reset stalled email'));
  });

  worker.on('failed', async (job, err) => {
    logger.warn({ jobId: job?.id, err: err.message }, 'Job failed');
    if (job?.id) {
      await prisma.email
        .updateMany({
          where: { id: job.id, status: EmailStatus.processing },
          data: { status: EmailStatus.scheduled },
        })
        .catch(() => {});
    }
  });

  return worker;
}
