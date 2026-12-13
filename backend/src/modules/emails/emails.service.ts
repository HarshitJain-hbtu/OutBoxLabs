import { EmailStatus } from '@prisma/client';
import { z } from 'zod';
import {
  EMAILS_INDEX,
  ensureEmailsIndex,
  getElasticClient,
  indexEmailDoc,
} from '../../lib/elastic';
import { logger } from '../../lib/logger';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../middleware/errorHandler';
import { enqueueEmailsInChunks, getEmailQueue } from '../../queue/emailQueue';
import { ensureSendersSeeded } from '../senders/senders.service';
import { ScheduleEmailsInput } from './emails.schema';

const emailValidator = z.string().email();

export function normalizeAndValidateRecipients(rawRecipients: string[]): string[] {
  const invalid: string[] = [];
  const unique = new Set<string>();

  for (const raw of rawRecipients) {
    const cleaned = raw.trim().toLowerCase();
    if (!cleaned) continue;
    if (!emailValidator.safeParse(cleaned).success) {
      invalid.push(raw);
    } else {
      unique.add(cleaned);
    }
  }

  if (invalid.length > 0) {
    throw new AppError(400, 'INVALID_RECIPIENTS', 'Some recipient emails are invalid', {
      invalid: invalid.slice(0, 20),
      totalInvalid: invalid.length,
    });
  }

  const list = Array.from(unique);
  if (list.length === 0) {
    throw new AppError(400, 'NO_RECIPIENTS', 'At least one valid recipient is required');
  }
  return list;
}

export async function scheduleEmailBatch(userId: string, input: ScheduleEmailsInput) {
  const recipients = normalizeAndValidateRecipients(input.recipients);
  // Ensure Redis/BullMQ is configured before creating DB rows.
  getEmailQueue();

  let senders = await prisma.sender.findMany({ orderBy: { createdAt: 'asc' } });
  if (senders.length === 0) {
    await ensureSendersSeeded();
    senders = await prisma.sender.findMany({ orderBy: { createdAt: 'asc' } });
  }
  if (senders.length === 0) {
    throw new AppError(500, 'NO_SENDERS', 'No sender accounts configured');
  }

  const startMs = new Date(input.startTime).getTime();

  const createdEmails = await prisma.$transaction(async (tx) => {
    const batch = await tx.batch.create({
      data: {
        userId,
        subject: input.subject,
        body: input.body,
        startTime: new Date(startMs),
        delayBetweenMs: input.delayBetweenMs,
        hourlyLimit: input.hourlyLimit,
      },
    });

    const rows = recipients.map((to, idx) => ({
      batchId: batch.id,
      userId,
      senderId: senders[idx % senders.length].id,
      to,
      subject: input.subject,
      body: input.body,
      status: EmailStatus.scheduled,
      scheduledAt: new Date(startMs + idx * input.delayBetweenMs),
    }));

    return tx.email.createManyAndReturn({ data: rows });
  });

  await enqueueEmailsInChunks(
    createdEmails.map((e) => ({ id: e.id, scheduledAt: e.scheduledAt }))
  );

  // Index into Elasticsearch in the background; failures are logged, not fatal
  ensureEmailsIndex()
    .then(() =>
      Promise.all(
        createdEmails.map((e) =>
          indexEmailDoc({
            id: e.id,
            to: e.to,
            subject: e.subject,
            body: e.body,
            status: e.status,
            scheduledAt: e.scheduledAt.toISOString(),
            sentAt: null,
            senderId: e.senderId,
            userId: e.userId,
          }).catch((err) => logger.warn({ err, emailId: e.id }, 'ES index failed'))
        )
      )
    )
    .catch(() => {});

  return { count: createdEmails.length, batchId: createdEmails[0]?.batchId };
}

export async function listUserEmails(
  userId: string,
  tab: 'scheduled' | 'sent',
  page: number,
  limit: number
) {
  const statuses: EmailStatus[] =
    tab === 'scheduled'
      ? [EmailStatus.scheduled, EmailStatus.processing]
      : [EmailStatus.sent, EmailStatus.failed];

  const where = { userId, status: { in: statuses } };
  const [items, total] = await Promise.all([
    prisma.email.findMany({
      where,
      orderBy: tab === 'scheduled' ? { scheduledAt: 'asc' } : { sentAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        to: true,
        subject: true,
        body: true,
        status: true,
        scheduledAt: true,
        sentAt: true,
        previewUrl: true,
        error: true,
      },
    }),
    prisma.email.count({ where }),
  ]);

  return { items, total, page, limit };
}

async function searchUserEmailsPostgres(
  userId: string,
  query: string,
  page: number,
  limit: number
) {
  const where = {
    userId,
    OR: [
      { to: { contains: query, mode: 'insensitive' as const } },
      { subject: { contains: query, mode: 'insensitive' as const } },
      { body: { contains: query, mode: 'insensitive' as const } },
    ],
  };

  const [items, total] = await Promise.all([
    prisma.email.findMany({
      where,
      orderBy: { scheduledAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        to: true,
        subject: true,
        body: true,
        status: true,
        scheduledAt: true,
        sentAt: true,
        previewUrl: true,
        error: true,
      },
    }),
    prisma.email.count({ where }),
  ]);

  return { items, total, page, limit };
}

export async function searchUserEmails(userId: string, query: string, page: number, limit: number) {
  const client = getElasticClient();
  if (!client) {
    return searchUserEmailsPostgres(userId, query, page, limit);
  }

  try {
    const result = await client.search({
      index: EMAILS_INDEX,
      from: (page - 1) * limit,
      size: limit,
      query: {
        bool: {
          must: [
            {
              multi_match: {
                query,
                fields: ['to', 'subject', 'body'],
                fuzziness: 'AUTO',
              },
            },
          ],
          filter: [{ term: { userId } }],
        },
      },
    });

    const hits = result.hits.hits.map((h) => h._source);
    const total =
      typeof result.hits.total === 'number' ? result.hits.total : result.hits.total?.value ?? 0;

    return { items: hits, total, page, limit };
  } catch (err) {
    logger.warn({ err }, 'Elasticsearch search failed; falling back to Postgres');
    return searchUserEmailsPostgres(userId, query, page, limit);
  }
}
