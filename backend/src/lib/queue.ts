import { Queue } from 'bullmq';
import { AppError } from '../middleware/errorHandler';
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

  return new Queue<EmailJobData>(EMAIL_QUEUE_NAME, {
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
}
