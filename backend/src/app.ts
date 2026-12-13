import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
import { ExpressAdapter } from '@bull-board/express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env, getMissingCoreEnv } from './config/env';
import { isRedisConfigured } from './lib/redis';
import { requireAuth } from './middleware/auth';
import { errorHandler } from './middleware/errorHandler';
import { authRouter } from './modules/auth/auth.routes';
import { emailsRouter } from './modules/emails/emails.routes';
import { listSendersWithUsage } from './modules/senders/senders.service';
import { slackRouter } from './modules/slack/slack.routes';
import { getEmailQueue } from './queue/emailQueue';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        const allowed = new Set<string>([env.FRONTEND_URL]);
        if (process.env.VERCEL_URL) allowed.add(`https://${process.env.VERCEL_URL}`);
        if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
          allowed.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
        }
        callback(null, allowed.has(origin));
      },
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', (_req, res) => {
    const missing = getMissingCoreEnv();
    if (missing.length > 0) {
      res.status(503).json({
        ok: false,
        error: 'Missing required environment configuration',
        missing,
      });
      return;
    }
    res.json({ ok: true });
  });

  app.use((req, res, next) => {
    if (req.path === '/health') {
      next();
      return;
    }
    const missing = getMissingCoreEnv();
    if (missing.length > 0) {
      res.status(503).json({
        error: {
          code: 'MISCONFIGURED_ENV',
          message: `Missing required environment variables: ${missing.join(', ')}`,
        },
      });
      return;
    }
    next();
  });

  app.use('/auth', authRouter);
  app.use('/api/emails', emailsRouter);
  app.use('/api/slack', slackRouter);

  app.get('/api/senders', requireAuth, async (_req, res, next) => {
    try {
      const senders = await listSendersWithUsage();
      res.json({ senders });
    } catch (err) {
      next(err);
    }
  });

  if (isRedisConfigured()) {
    const serverAdapter = new ExpressAdapter();
    serverAdapter.setBasePath('/admin/queues');
    createBullBoard({
      queues: [new BullMQAdapter(getEmailQueue())],
      serverAdapter,
    });
    app.use('/admin/queues', requireAuth, serverAdapter.getRouter());
  } else {
    app.use('/admin/queues', requireAuth, (_req, res) => {
      res.status(503).json({
        error: {
          code: 'REDIS_NOT_CONFIGURED',
          message: 'REDIS_URL is not configured or invalid',
        },
      });
    });
  }

  app.use(errorHandler);
  return app;
}
