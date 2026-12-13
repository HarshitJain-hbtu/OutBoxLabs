import { EmailStatus } from '@prisma/client';
import { logger } from '../lib/logger';
import { prisma } from '../lib/prisma';
import { enqueueEmailsInChunks, getEmailQueue } from './emailQueue';

export async function reconcile(): Promise<void> {
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);

  // Reset emails stuck in processing for > 5 minutes back to scheduled
  const resetResult = await prisma.email.updateMany({
    where: {
      status: EmailStatus.processing,
      scheduledAt: { lt: fiveMinutesAgo },
    },
    data: { status: EmailStatus.scheduled },
  });

  if (resetResult.count > 0) {
    logger.info({ count: resetResult.count }, 'Reconcile reset stale processing emails');
  }

  const pendingEmails = await prisma.email.findMany({
    where: { status: EmailStatus.scheduled },
    select: { id: true, scheduledAt: true },
    orderBy: { scheduledAt: 'asc' },
  });

  const emailQueue = getEmailQueue();
  const missing: Array<{ id: string; scheduledAt: Date }> = [];
  for (const email of pendingEmails) {
    const existing = await emailQueue.getJob(email.id);
    if (!existing) {
      missing.push(email);
    }
  }

  if (missing.length > 0) {
    await enqueueEmailsInChunks(missing);
    logger.info({ count: missing.length }, 'Reconcile re-queued missing delayed jobs');
  } else {
    logger.info('Reconcile complete: no missing jobs');
  }
}
