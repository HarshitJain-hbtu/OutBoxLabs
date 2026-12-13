import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { logger } from '../../lib/logger';
import { prisma } from '../../lib/prisma';
import { getRedis } from '../../lib/redis';
import { AppError } from '../../middleware/errorHandler';

interface SlackOAuthResponse {
  ok: boolean;
  error?: string;
  incoming_webhook?: {
    url: string;
    channel: string;
  };
}

function assertSlackConfigured(): void {
  if (!env.SLACK_CLIENT_ID || !env.SLACK_CLIENT_SECRET) {
    throw new AppError(
      503,
      'SLACK_NOT_CONFIGURED',
      'SLACK_CLIENT_ID and SLACK_CLIENT_SECRET must be configured'
    );
  }
}

export function getSlackConnectUrl(
  userId: string,
  redirectUri: string = env.SLACK_REDIRECT_URI
): string {
  assertSlackConfigured();
  if (!redirectUri) {
    throw new AppError(503, 'SLACK_NOT_CONFIGURED', 'SLACK_REDIRECT_URI must be configured');
  }
  const state = jwt.sign({ userId }, env.JWT_SECRET, { expiresIn: '10m' });
  const params = new URLSearchParams({
    client_id: env.SLACK_CLIENT_ID,
    scope: 'incoming-webhook',
    redirect_uri: redirectUri,
    state,
  });
  return `https://slack.com/oauth/v2/authorize?${params.toString()}`;
}

export function verifySlackState(state: string): string {
  try {
    const payload = jwt.verify(state, env.JWT_SECRET) as { userId: string };
    return payload.userId;
  } catch {
    throw new AppError(400, 'INVALID_STATE', 'Invalid or expired Slack OAuth state');
  }
}

export async function exchangeSlackCode(
  userId: string,
  code: string,
  redirectUri: string = env.SLACK_REDIRECT_URI
) {
  assertSlackConfigured();
  const res = await fetch('https://slack.com/api/oauth.v2.access', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.SLACK_CLIENT_ID,
      client_secret: env.SLACK_CLIENT_SECRET,
      code,
      redirect_uri: redirectUri,
    }),
  });

  const data = (await res.json()) as SlackOAuthResponse;
  if (!data.ok || !data.incoming_webhook?.url) {
    throw new AppError(400, 'SLACK_OAUTH_FAILED', data.error || 'Slack OAuth exchange failed');
  }

  return prisma.slackConnection.upsert({
    where: { userId },
    update: {
      webhookUrl: data.incoming_webhook.url,
      channel: data.incoming_webhook.channel,
    },
    create: {
      userId,
      webhookUrl: data.incoming_webhook.url,
      channel: data.incoming_webhook.channel,
    },
  });
}

export async function getSlackStatus(userId: string) {
  const conn = await prisma.slackConnection.findUnique({
    where: { userId },
    select: { channel: true },
  });
  return conn ? { connected: true, channel: conn.channel } : { connected: false, channel: null };
}

export async function disconnectSlack(userId: string): Promise<void> {
  await prisma.slackConnection.deleteMany({ where: { userId } });
}

export async function notifySlackRateLimit(params: {
  userId: string;
  senderId: string;
  senderEmail: string;
  limit: number;
  nextWindow: Date;
  hourWindow: string;
}): Promise<void> {
  try {
    const conn = await prisma.slackConnection.findUnique({
      where: { userId: params.userId },
      select: { webhookUrl: true },
    });
    if (!conn) return;

    const notifyKey = `slack:notified:${params.senderId}:${params.hourWindow}`;
    const acquired = await getRedis().set(notifyKey, '1', 'EX', 3600, 'NX');
    if (!acquired) return;

    const text = `Rate limit reached for sender ${params.senderEmail} (${params.limit}/hr). Remaining emails rolled over to ${params.nextWindow.toISOString()}.`;
    const res = await fetch(conn.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });

    if (!res.ok) {
      logger.warn({ status: res.status, userId: params.userId }, 'Slack webhook returned non-OK');
    }
  } catch (err) {
    logger.warn({ err, userId: params.userId }, 'Failed to send Slack rate-limit notification');
  }
}
