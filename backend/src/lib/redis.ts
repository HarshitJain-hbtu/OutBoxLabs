import Redis, { RedisOptions } from 'ioredis';
import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';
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
    connectTimeout: 5000,
    tls: useTls ? {} : undefined,
    retryStrategy(times: number) {
      return Math.min(times * 200, 5000);
    },
  };
}

let cachedOptions: RedisOptions | null | undefined;

export function getRedisConnectionOptions(): RedisOptions | null {
  if (cachedOptions !== undefined) return cachedOptions;
  if (!env.REDIS_URL) {
    cachedOptions = null;
    return null;
  }
  try {
    cachedOptions = buildRedisOptions(env.REDIS_URL);
    return cachedOptions;
  } catch (err) {
    logger.warn({ err }, 'Invalid REDIS_URL configuration');
    cachedOptions = null;
    return null;
  }
}

export function isRedisConfigured(): boolean {
  return getRedisConnectionOptions() !== null;
}

let redisInstance: Redis | null = null;

export function getRedis(): Redis {
  if (redisInstance) return redisInstance;
  const options = getRedisConnectionOptions();
  if (!options) {
    throw new AppError(503, 'REDIS_NOT_CONFIGURED', 'REDIS_URL is not configured or invalid');
  }
  redisInstance = new Redis(options);
  redisInstance.on('error', (err) => {
    logger.error({ err: err.message }, 'Redis connection error');
  });
  return redisInstance;
}

export async function closeRedis(): Promise<void> {
  if (redisInstance) {
    await redisInstance.quit();
    redisInstance = null;
  }
}

export async function checkRedisEvictionPolicy(): Promise<void> {
  try {
    const res = (await getRedis().config('GET', 'maxmemory-policy')) as string[];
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
