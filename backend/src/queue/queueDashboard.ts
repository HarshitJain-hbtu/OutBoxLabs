import fs from 'node:fs';
import path from 'node:path';
import { Request, RequestHandler, Response } from 'express';
import { logger } from '../lib/logger';
import { getEmailQueue } from './emailQueue';

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function resolveBullBoardUiBasePath(): string | null {
  const candidates: string[] = [];

  try {
    if (typeof require !== 'undefined' && typeof require.resolve === 'function') {
      candidates.push(path.dirname(require.resolve('@bull-board/ui/package.json')));
    }
  } catch {
    // ignore when not resolvable via require.resolve
  }

  candidates.push(
    path.resolve(process.cwd(), 'node_modules/@bull-board/ui'),
    path.resolve(process.cwd(), 'backend/node_modules/@bull-board/ui')
  );

  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'dist', 'index.ejs'))) {
      return dir;
    }
  }
  return null;
}

let cachedBullBoardRouter: RequestHandler | null | undefined;

async function getBullBoardRouter(): Promise<RequestHandler | null> {
  if (cachedBullBoardRouter !== undefined) return cachedBullBoardRouter;

  const uiBasePath = resolveBullBoardUiBasePath();
  if (!uiBasePath) {
    logger.warn('BullBoard UI assets not found; using built-in queue dashboard');
    cachedBullBoardRouter = null;
    return null;
  }

  try {
    const [{ createBullBoard }, { BullMQAdapter }, { ExpressAdapter }] = await Promise.all([
      import('@bull-board/api'),
      import('@bull-board/api/bullMQAdapter'),
      import('@bull-board/express'),
    ]);

    const serverAdapter = new ExpressAdapter();
    serverAdapter.setBasePath('/admin/queues');
    createBullBoard({
      queues: [new BullMQAdapter(getEmailQueue())],
      serverAdapter,
      options: { uiBasePath },
    });

    const router: RequestHandler = serverAdapter.getRouter();
    cachedBullBoardRouter = router;
    return router;
  } catch (err) {
    logger.warn({ err }, 'Failed to initialize BullBoard; using built-in queue dashboard');
    cachedBullBoardRouter = null;
    return null;
  }
}

async function renderFallbackQueueDashboard(req: Request, res: Response): Promise<void> {
  const queue = getEmailQueue();
  const [counts, jobs] = await Promise.all([
    queue.getJobCounts('waiting', 'active', 'delayed', 'completed', 'failed', 'paused'),
    queue.getJobs(['active', 'waiting', 'delayed', 'failed', 'completed'], 0, 49, true),
  ]);

  const jobsWithState = await Promise.all(
    jobs.map(async (job) => {
      const state = await job.getState().catch(() => 'unknown');
      return {
        id: job.id ?? '—',
        state,
        emailId: job.data?.emailId ?? '—',
        attemptsMade: job.attemptsMade ?? 0,
        scheduledFor: new Date((job.timestamp || Date.now()) + (job.delay || 0)).toISOString(),
        failedReason: job.failedReason ?? '',
      };
    })
  );

  const countCards = [
    ['Waiting', counts.waiting ?? 0],
    ['Delayed', counts.delayed ?? 0],
    ['Active', counts.active ?? 0],
    ['Completed', counts.completed ?? 0],
    ['Failed', counts.failed ?? 0],
    ['Paused', counts.paused ?? 0],
  ]
    .map(
      ([label, value]) => `
        <div style="background:#fff;border:1px solid #E6E1D8;border-radius:10px;padding:14px 16px;">
          <div style="font-size:12px;color:#6B665E;">${escapeHtml(label)}</div>
          <div style="margin-top:4px;font-size:22px;font-weight:600;color:#1F1D1A;">${escapeHtml(value)}</div>
        </div>`
    )
    .join('');

  const rowsHtml =
    jobsWithState.length === 0
      ? `<tr><td colspan="6" style="padding:28px;text-align:center;color:#6B665E;">No jobs in queue right now.</td></tr>`
      : jobsWithState
          .map(
            (job) => `
          <tr style="border-top:1px solid #E6E1D8;">
            <td style="padding:10px 14px;font-family:monospace;font-size:12px;">${escapeHtml(job.id)}</td>
            <td style="padding:10px 14px;"><span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:12px;background:#FAF8F4;border:1px solid #E6E1D8;">${escapeHtml(job.state)}</span></td>
            <td style="padding:10px 14px;font-family:monospace;font-size:12px;">${escapeHtml(job.emailId)}</td>
            <td style="padding:10px 14px;font-size:13px;">${escapeHtml(job.attemptsMade)}</td>
            <td style="padding:10px 14px;font-size:12px;color:#6B665E;">${escapeHtml(job.scheduledFor)}</td>
            <td style="padding:10px 14px;font-size:12px;color:#991B1B;">${escapeHtml(job.failedReason || '—')}</td>
          </tr>`
          )
          .join('');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Outbox · Queue Dashboard</title>
</head>
<body style="margin:0;background:#FAF8F4;color:#1F1D1A;font-family:system-ui,-apple-system,sans-serif;line-height:1.5;">
  <div style="max-width:1080px;margin:0 auto;padding:32px 20px;">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:24px;">
      <div>
        <h1 style="margin:0;font-size:24px;font-weight:600;">Queue Dashboard</h1>
        <p style="margin:4px 0 0;font-size:14px;color:#6B665E;">Queue: <code>${escapeHtml(queue.name)}</code> (showing up to 50 recent jobs)</p>
      </div>
      <div style="display:flex;gap:10px;align-items:center;">
        <a href="/dashboard" style="padding:8px 14px;border-radius:8px;border:1px solid #E6E1D8;background:#fff;color:#1F1D1A;text-decoration:none;font-size:13px;font-weight:500;">Back to Dashboard</a>
        <a href="${escapeHtml(req.originalUrl || '/admin/queues')}" style="padding:8px 14px;border-radius:8px;background:#2F5D50;color:#fff;text-decoration:none;font-size:13px;font-weight:500;">Refresh</a>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px;margin-bottom:24px;">
      ${countCards}
    </div>
    <div style="background:#fff;border:1px solid #E6E1D8;border-radius:10px;overflow-x:auto;">
      <table style="width:100%;border-collapse:collapse;text-align:left;">
        <thead>
          <tr style="background:#FAF8F4;font-size:12px;color:#6B665E;text-transform:uppercase;">
            <th style="padding:10px 14px;">Job ID</th>
            <th style="padding:10px 14px;">State</th>
            <th style="padding:10px 14px;">Email ID</th>
            <th style="padding:10px 14px;">Attempts</th>
            <th style="padding:10px 14px;">Scheduled / Created</th>
            <th style="padding:10px 14px;">Error</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    </div>
  </div>
</body>
</html>`;

  res.status(200).type('html').send(html);
}

export const queueDashboardMiddleware: RequestHandler = async (req, res, next) => {
  try {
    const bullBoardRouter = await getBullBoardRouter();
    if (bullBoardRouter) {
      bullBoardRouter(req, res, (err?: unknown) => {
        if (err) {
          logger.warn({ err }, 'BullBoard request failed; falling back to built-in queue view');
          renderFallbackQueueDashboard(req, res).catch(next);
          return;
        }
        next();
      });
      return;
    }

    await renderFallbackQueueDashboard(req, res);
  } catch (err) {
    logger.error({ err }, 'Queue dashboard error');
    const message = err instanceof Error ? err.message : 'Unable to connect to Redis queue';
    res
      .status(503)
      .type('html')
      .send(
        `<!doctype html><html><body style="font-family:system-ui,sans-serif;background:#FAF8F4;padding:40px;color:#1F1D1A;"><div style="max-width:480px;margin:0 auto;background:#fff;border:1px solid #E6E1D8;border-radius:10px;padding:24px;"><h2 style="margin:0 0 8px;">Queue Dashboard Unavailable</h2><p style="color:#6B665E;font-size:14px;">${escapeHtml(
          message
        )}</p><a href="/dashboard" style="color:#2F5D50;font-size:14px;font-weight:500;">Return to Dashboard</a></div></body></html>`
      );
  }
};
