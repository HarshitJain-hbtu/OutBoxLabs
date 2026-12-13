import { z } from 'zod';
import { env } from '../../config/env';

export const scheduleEmailsSchema = z.object({
  subject: z.string().trim().min(1, 'Subject is required').max(200, 'Subject max 200 chars'),
  body: z.string().trim().min(1, 'Body is required').max(10000, 'Body max 10000 chars'),
  recipients: z
    .array(z.string())
    .min(1, 'At least 1 recipient is required')
    .max(5000, 'Maximum 5000 recipients per batch'),
  startTime: z.string().refine((val) => {
    const parsed = new Date(val);
    if (Number.isNaN(parsed.getTime())) return false;
    return parsed.getTime() >= Date.now() - 60_000;
  }, 'startTime must be a valid ISO date not more than 1 minute in the past'),
  delayBetweenMs: z.coerce
    .number()
    .int()
    .min(
      env.MIN_DELAY_BETWEEN_EMAILS_MS,
      `delayBetweenMs must be at least ${env.MIN_DELAY_BETWEEN_EMAILS_MS}ms`
    ),
  hourlyLimit: z.coerce.number().int().min(1).max(10000),
});

export type ScheduleEmailsInput = z.infer<typeof scheduleEmailsSchema>;
