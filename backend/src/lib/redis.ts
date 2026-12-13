import Redis, { RedisOptions } from 'ioredis';
import { env } from '../config/env';
import { logger } from './logger';

export function buildRedisOptions(urlStr: string): RedisOptions {
  const url = new URL(urlStr);
  const useTls = url.protocol === 'rediss:';

  return {
    host: url.hostname,
    port: Number(url.port || (useTls ? 6380 : 6379)),
    username: url.username ? decodeURIComponent(url.username) : undefined,
    password: url.password ? decodeURIComponent(url.password) : undefined,
    maxRetriesPerRequest: null,
    tls: useTls ? {} : undefined,
    retryStrategy(times: number) {
      return Math.min(times * 200, 5000);
    },
  };
}

export const redisConnectionOptions: RedisOptions = buildRedisOptions(env.REDIS_URL);

export const redis = new Redis(redisConnectionOptions);

redis.on('error', (err) => {
  logger.error({ err: err.message }, 'Redis connection error');
});

export async function checkRedisEvictionPolicy(): Promise<void> {
  try {
    const res = (await redis.config('GET', 'maxmemory-policy')) as string[];
    const policy = Array.isArray(res) ? res[1] : undefined;
    if (policy && policy !== 'noeviction') {
      logger.warn(
        { policy },
        'Redis maxmemory-policy is not noeviction; BullMQ requires noeviction to avoid dropping jobs'
      );
    }
  } catch {
    // CONFIG GET may be disabled on managed Redis Cloud plans; skip silently
  }
}
