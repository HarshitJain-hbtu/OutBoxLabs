import { createApp } from './app';
import { assertServerEnv, env } from './config/env';
import { ensureEmailsIndex } from './lib/elastic';
import { logger } from './lib/logger';
import { prisma } from './lib/prisma';
import { checkRedisEvictionPolicy, closeRedis } from './lib/redis';
import { ensureSendersSeeded } from './modules/senders/senders.service';
import { closeEmailQueue } from './queue/emailQueue';
import { reconcile } from './queue/reconcile';

async function main() {
  assertServerEnv(true);
  await checkRedisEvictionPolicy();
  await ensureEmailsIndex();
  await ensureSendersSeeded();
  await reconcile();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, 'API server listening');
  });

  const shutdown = async () => {
    logger.info('Shutting down API server');
    server.close();
    await closeEmailQueue();
    await closeRedis();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((err) => {
  logger.error({ err }, 'API boot failed');
  process.exit(1);
});
