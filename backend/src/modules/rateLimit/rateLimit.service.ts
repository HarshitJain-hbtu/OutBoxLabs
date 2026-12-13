import { env } from '../../config/env';
import { logger } from '../../lib/logger';
import { getRedis } from '../../lib/redis';
import { HOURLY_LIMIT_LUA } from './hourlyLimit.lua';

const seenBatchLimits = new Map<string, number>();

export function formatUtcHourWindow(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const h = String(date.getUTCHours()).padStart(2, '0');
  return `${y}${m}${d}${h}`;
}

export function getRateLimitKey(senderId: string, date: Date = new Date()): string {
  return `rate:${senderId}:${formatUtcHourWindow(date)}`;
}

export function getNextHourWindowStart(now: Date = new Date()): Date {
  const next = new Date(now);
  next.setUTCMinutes(0, 0, 0);
  next.setUTCHours(next.getUTCHours() + 1);
  return next;
}

export async function tryConsumeHourlyQuota(
  senderId: string,
  hourlyLimit: number
): Promise<{ allowed: boolean; currentCount: number; hourWindow: string }> {
  const now = new Date();
  const hourWindow = formatUtcHourWindow(now);
  const key = `rate:${senderId}:${hourWindow}`;

  const prevLimit = seenBatchLimits.get(key);
  if (prevLimit !== undefined && prevLimit !== hourlyLimit) {
    logger.warn(
      { senderId, hourWindow, prevLimit, hourlyLimit },
      'Multiple batches with different hourlyLimit share a sender in the same hour window'
    );
  }
  seenBatchLimits.set(key, hourlyLimit);

  const result = (await getRedis().eval(
    HOURLY_LIMIT_LUA,
    1,
    key,
    String(hourlyLimit)
  )) as number;

  return {
    allowed: result !== -1,
    currentCount: result,
    hourWindow,
  };
}

export async function computeRolloverTarget(
  senderId: string,
  currentWindow: string,
  hourlyLimit: number
): Promise<Date> {
  const rolloverKey = `rollover:${senderId}:${currentWindow}`;
  const rank = await getRedis().incr(rolloverKey);
  if (rank === 1) {
    await getRedis().expire(rolloverKey, 48 * 3600);
  }

  const idx = rank - 1;
  const hoursAhead = 1 + Math.floor(idx / hourlyLimit);
  const slotInHour = idx % hourlyLimit;

  const baseWindow = getNextHourWindowStart();
  baseWindow.setUTCHours(baseWindow.getUTCHours() - 1 + hoursAhead);

  const targetMs = baseWindow.getTime() + slotInHour * env.MIN_DELAY_BETWEEN_EMAILS_MS;
  return new Date(targetMs);
}

export async function getSenderCurrentHourUsage(senderId: string): Promise<number> {
  const key = getRateLimitKey(senderId);
  const val = await getRedis().get(key);
  return val ? Number(val) : 0;
}
