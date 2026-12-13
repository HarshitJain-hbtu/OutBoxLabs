import { createEmailQueue } from '../lib/queue';

export const emailQueue = createEmailQueue();

const CHUNK_SIZE = 200;

export async function enqueueEmailsInChunks(
  emails: Array<{ id: string; scheduledAt: Date }>
): Promise<void> {
  const now = Date.now();
  for (let i = 0; i < emails.length; i += CHUNK_SIZE) {
    const chunk = emails.slice(i, i + CHUNK_SIZE);
    await emailQueue.addBulk(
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
