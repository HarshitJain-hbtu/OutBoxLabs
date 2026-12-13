import { describe, it, expect } from 'vitest';
import {
  formatUtcHourWindow,
  getRateLimitKey,
  getNextHourWindowStart,
} from './rateLimit.service';

describe('formatUtcHourWindow', () => {
  it('formats a date as YYYYMMDDHH in UTC', () => {
    const d = new Date(Date.UTC(2026, 0, 15, 13, 45, 30)); // 2026-01-15T13:45:30Z
    expect(formatUtcHourWindow(d)).toBe('2026011513');
  });

  it('zero-pads month, day, and hour', () => {
    const d = new Date(Date.UTC(2026, 0, 5, 3, 0, 0)); // Jan 5, 03:00 UTC
    expect(formatUtcHourWindow(d)).toBe('2026010503');
  });
});

describe('getRateLimitKey', () => {
  it('returns rate:{senderId}:{hourWindow}', () => {
    const d = new Date(Date.UTC(2026, 5, 1, 10, 0, 0));
    expect(getRateLimitKey('sender-123', d)).toBe('rate:sender-123:2026060110');
  });
});

describe('getNextHourWindowStart', () => {
  it('returns the start of the next UTC hour', () => {
    const now = new Date(Date.UTC(2026, 0, 15, 13, 45, 30));
    const next = getNextHourWindowStart(now);
    expect(next.toISOString()).toBe('2026-01-15T14:00:00.000Z');
  });

  it('rolls over to the next day at 23:xx', () => {
    const now = new Date(Date.UTC(2026, 0, 15, 23, 59, 0));
    const next = getNextHourWindowStart(now);
    expect(next.toISOString()).toBe('2026-01-16T00:00:00.000Z');
  });
});
