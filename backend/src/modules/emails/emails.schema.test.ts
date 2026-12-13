import { describe, it, expect } from 'vitest';
import { scheduleEmailsSchema } from './emails.schema';

const futureIso = () => new Date(Date.now() + 60_000).toISOString();

const validInput = {
  subject: 'Hello',
  body: 'World',
  recipients: ['a@b.com'],
  startTime: futureIso(),
  delayBetweenMs: 2000,
  hourlyLimit: 100,
};

describe('scheduleEmailsSchema', () => {
  it('accepts a valid payload', () => {
    const parsed = scheduleEmailsSchema.safeParse(validInput);
    expect(parsed.success).toBe(true);
  });

  it('rejects empty subject', () => {
    const parsed = scheduleEmailsSchema.safeParse({ ...validInput, subject: '   ' });
    expect(parsed.success).toBe(false);
  });

  it('rejects subject over 200 chars', () => {
    const parsed = scheduleEmailsSchema.safeParse({
      ...validInput,
      subject: 'x'.repeat(201),
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects empty recipients array', () => {
    const parsed = scheduleEmailsSchema.safeParse({ ...validInput, recipients: [] });
    expect(parsed.success).toBe(false);
  });

  it('rejects startTime in the past', () => {
    const parsed = scheduleEmailsSchema.safeParse({
      ...validInput,
      startTime: new Date(Date.now() - 120_000).toISOString(),
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects delayBetweenMs below the configured minimum', () => {
    const parsed = scheduleEmailsSchema.safeParse({
      ...validInput,
      delayBetweenMs: 50,
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects hourlyLimit of 0', () => {
    const parsed = scheduleEmailsSchema.safeParse({ ...validInput, hourlyLimit: 0 });
    expect(parsed.success).toBe(false);
  });

  it('coerces numeric strings to numbers', () => {
    const parsed = scheduleEmailsSchema.safeParse({
      ...validInput,
      delayBetweenMs: '2000',
      hourlyLimit: '50',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.delayBetweenMs).toBe(2000);
      expect(parsed.data.hourlyLimit).toBe(50);
    }
  });
});
