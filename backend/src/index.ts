import { NextFunction, Request, Response } from 'express';
import { createApp } from './app';
import { ensureEmailsIndex } from './lib/elastic';
import { logger } from './lib/logger';
import { ensureSendersSeeded } from './modules/senders/senders.service';

const app = createApp();

let bootPromise: Promise<void> | null = null;

function ensureBootstrapped(): Promise<void> {
  if (!bootPromise) {
    bootPromise = Promise.all([ensureEmailsIndex(), ensureSendersSeeded()])
      .then(() => undefined)
      .catch((err) => {
        logger.error({ err }, 'Serverless bootstrap failed');
        bootPromise = null;
        throw err;
      });
  }
  return bootPromise;
}

const serverlessApp = async (req: Request, res: Response, next?: NextFunction) => {
  try {
    await ensureBootstrapped();
    return app(req, res, next as NextFunction);
  } catch (err) {
    if (next) {
      return next(err);
    }
    // Vercel invokes the handler with (req, res) only — send error directly.
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Server failed to bootstrap',
      },
    });
  }
};

export default serverlessApp;
