import '../src/config/env';
import { getElasticClient } from '../src/lib/elastic';
import { prisma } from '../src/lib/prisma';
import { closeRedis, getRedis } from '../src/lib/redis';

async function check() {
  let failed = false;

  try {
    await prisma.$queryRaw`SELECT 1`;
    console.log('Postgres: OK');
    try {
      const userCount = await prisma.user.count();
      console.log(`Postgres tables: OK (users=${userCount})`);
    } catch {
      failed = true;
      console.error('Postgres tables: FAIL - run npx prisma db push (or npx prisma migrate deploy)');
    }
  } catch (err) {
    failed = true;
    console.error('Postgres: FAIL -', err instanceof Error ? err.message : err);
  }

  try {
    const pong = await getRedis().ping();
    console.log(`Redis: ${pong === 'PONG' ? 'OK' : 'FAIL'}`);
  } catch (err) {
    failed = true;
    console.error('Redis: FAIL -', err instanceof Error ? err.message : err);
  }

  try {
    const elastic = getElasticClient();
    if (!elastic) {
      console.log('Elasticsearch: SKIPPED (not configured)');
    } else {
      await elastic.ping();
      console.log('Elasticsearch: OK');
    }
  } catch (err) {
    failed = true;
    console.error('Elasticsearch: FAIL -', err instanceof Error ? err.message : err);
  }

  await closeRedis();
  await prisma.$disconnect();
  process.exit(failed ? 1 : 0);
}

check();
