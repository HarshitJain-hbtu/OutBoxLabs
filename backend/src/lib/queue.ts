import { Queue } from 'bullmq';
import { redisConnectionOptions } from './redis';

export const EMAIL_QUEUE_NAME = 'email-send-queue';

export interface EmailJobData {
  emailId: string;
}

export function createEmailQueue(): Queue<EmailJobData> {
  return new Queue<EmailJobData>(EMAIL_QUEUE_NAME, {
    connection: redisConnectionOptions,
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
