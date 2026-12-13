import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { scheduleEmailsSchema } from './emails.schema';
import { listUserEmails, scheduleEmailBatch, searchUserEmails } from './emails.service';

export const emailsRouter = Router();

const scheduleLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: 'TOO_MANY_REQUESTS', message: 'Too many schedule requests' } },
});

emailsRouter.use(requireAuth);

emailsRouter.post(
  '/schedule',
  scheduleLimiter,
  validateBody(scheduleEmailsSchema),
  async (req, res, next) => {
    try {
      const result = await scheduleEmailBatch(req.user!.userId, req.body);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }
);

emailsRouter.get('/', async (req, res, next) => {
  try {
    const status = req.query.status === 'sent' ? 'sent' : 'scheduled';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
    const data = await listUserEmails(req.user!.userId, status, page, limit);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

emailsRouter.get('/search', async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '').trim();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));

    if (!q) {
      res.json({ items: [], total: 0, page, limit });
      return;
    }

    const data = await searchUserEmails(req.user!.userId, q, page, limit);
    res.json(data);
  } catch (err) {
    next(err);
  }
});
