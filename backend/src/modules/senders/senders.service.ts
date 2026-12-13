import nodemailer from 'nodemailer';
import { env } from '../../config/env';
import { logger } from '../../lib/logger';
import { prisma } from '../../lib/prisma';
import { getSenderCurrentHourUsage } from '../rateLimit/rateLimit.service';

export async function ensureSendersSeeded(): Promise<void> {
  const count = await prisma.sender.count();
  const needed = env.SENDER_COUNT - count;
  if (needed <= 0) return;

  logger.info({ count: needed }, 'Seeding Ethereal sender accounts');
  for (let i = 0; i < needed; i++) {
    const account = await nodemailer.createTestAccount();
    await prisma.sender.create({
      data: {
        email: account.user,
        host: account.smtp.host,
        port: account.smtp.port,
        user: account.user,
        pass: account.pass,
      },
    });
  }
  logger.info({ count: needed }, 'Ethereal sender accounts created');
}

export async function listSendersWithUsage() {
  const senders = await prisma.sender.findMany({
    orderBy: { createdAt: 'asc' },
    select: { id: true, email: true, host: true, port: true, createdAt: true },
  });

  const withUsage = await Promise.all(
    senders.map(async (s) => ({
      ...s,
      currentHourUsage: await getSenderCurrentHourUsage(s.id),
    }))
  );

  return withUsage;
}
