import { env } from '../src/config/env';
import { prisma } from '../src/lib/prisma';
import { closeRedis } from '../src/lib/redis';
import { scheduleEmailBatch } from '../src/modules/emails/emails.service';
import { ensureSendersSeeded } from '../src/modules/senders/senders.service';
import { closeEmailQueue } from '../src/queue/emailQueue';

async function main() {
  await ensureSendersSeeded();

  const targetEmail = env.LOAD_TEST_USER_EMAIL?.trim();
  const user = targetEmail
    ? await prisma.user.findUnique({ where: { email: targetEmail } })
    : await prisma.user.findFirst({ orderBy: { createdAt: 'asc' } });

  if (!user) {
    console.error(
      targetEmail
        ? `User ${targetEmail} not found. Log in once via Google OAuth first.`
        : 'No user found in DB. Log in once via Google OAuth first.'
    );
    process.exit(1);
  }

  console.log(`Using user: ${user.email} (${user.id})`);

  const recipients = Array.from({ length: 1200 }, (_, i) => `loadtest+${i + 1}@example.com`);
  const result = await scheduleEmailBatch(user.id, {
    subject: 'Load Test Campaign (1200 emails)',
    body: 'Testing hourly rate limit roll-over and Slack alert.',
    recipients,
    startTime: new Date().toISOString(),
    delayBetweenMs: env.MIN_DELAY_BETWEEN_EMAILS_MS,
    hourlyLimit: 20,
  });

  console.log('Scheduled load test batch:', result);
  await closeEmailQueue();
  await closeRedis();
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
