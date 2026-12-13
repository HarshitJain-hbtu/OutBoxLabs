import { Queue } from 'bullmq';
import { createEmailQueue, EmailJobData } from '../lib/queue';

let queueInstance: Queue<EmailJobData> | null = null;

export function getEmailQueue(): Queue<EmailJobData> {
  if (!queueInstance) {
    queueInstance = createEmailQueue();
  }
  return queueInstance;
}

export async function closeEmailQueue(): Promise<void> {
  if (queueInstance) {
    await queueInstance.close();
    queueInstance = null;
  }
}

const CHUNK_SIZE = 200;

export async function enqueueEmailsInChunks(
  emails: Array<{ id: string; scheduledAt: Date }>
): Promise<void> {
  const queue = getEmailQueue();
  const now = Date.now();
  for (let i = 0; i < emails.length; i += CHUNK_SIZE) {
    const chunk = emails.slice(i, i + CHUNK_SIZE);
    await queue.addBulk(
      chunk.map((email) => ({
        name: 'send-email',
        data: { emailId: email.id },
        opts: {
          jobId: email.id,
          delay: Math.max(0, email.scheduledAt.getTime() - now),
        },
      }))
    );
  }
}
