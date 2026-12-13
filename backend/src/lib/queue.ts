import { Queue } from 'bullmq';
import { AppError } from '../middleware/errorHandler';
import { logger } from './logger';
import { getRedisConnectionOptions } from './redis';

export const EMAIL_QUEUE_NAME = 'email-send-queue';

export interface EmailJobData {
  emailId: string;
}

export function createEmailQueue(): Queue<EmailJobData> {
  const connection = getRedisConnectionOptions();
  if (!connection) {
    throw new AppError(503, 'REDIS_NOT_CONFIGURED', 'REDIS_URL is not configured or invalid');
  }

  const queue = new Queue<EmailJobData>(EMAIL_QUEUE_NAME, {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 5000,
      },
      removeOnComplete: { age: 3600, count: 1000 },
      removeOnFail: { age: 86400 },
    },
  });

  queue.on('error', (err) => {
    logger.error({ err: err.message }, 'BullMQ queue error');
  });

  return queue;
}
