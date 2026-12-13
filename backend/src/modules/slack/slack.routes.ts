import { Router } from 'express';
import { env } from '../../config/env';
import { resolveCallbackUrl, resolveFrontendUrl } from '../../lib/requestOrigin';
import { requireAuth } from '../../middleware/auth';
import { AppError } from '../../middleware/errorHandler';
import {
  disconnectSlack,
  exchangeSlackCode,
  getSlackConnectUrl,
  getSlackStatus,
  verifySlackState,
} from './slack.service';

export const slackRouter = Router();

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderSlackErrorHtml(message: string, frontendUrl: string): string {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Slack Connection Failed</title></head>
<body style="font-family:system-ui,sans-serif;background:#FAF8F4;color:#1F1D1A;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;">
  <div style="background:#fff;border:1px solid #E6E1D8;border-radius:10px;padding:32px;max-width:420px;text-align:center;">
    <h1 style="margin:0 0 8px;font-size:20px;">Slack connection failed</h1>
    <p style="margin:0 0 20px;color:#6B665E;font-size:14px;">${escapeHtml(message)}</p>
    <a href="${escapeHtml(frontendUrl)}/dashboard" style="color:#2F5D50;font-size:14px;font-weight:500;">Return to Dashboard</a>
  </div>
</body>
</html>`;
}

slackRouter.get('/connect', requireAuth, (req, res) => {
  const frontendUrl = resolveFrontendUrl(req);
  try {
    const redirectUri = resolveCallbackUrl(req, env.SLACK_REDIRECT_URI, '/api/slack/callback');
    const url = getSlackConnectUrl(req.user!.userId, redirectUri);
    res.redirect(url);
  } catch (err) {
    const msg = err instanceof AppError ? err.message : 'Slack integration is not configured.';
    res.status(503).send(renderSlackErrorHtml(msg, frontendUrl));
  }
});

slackRouter.get('/callback', async (req, res) => {
  const frontendUrl = resolveFrontendUrl(req);
  try {
    const code = req.query.code as string | undefined;
    const state = req.query.state as string | undefined;
    if (!code || !state) {
      res.status(400).send(renderSlackErrorHtml('Missing OAuth code or state parameter.', frontendUrl));
      return;
    }

    let userId: string;
    try {
      userId = verifySlackState(state);
    } catch {
      res
        .status(400)
        .send(
          renderSlackErrorHtml(
            'Invalid or expired Slack OAuth state. Please try connecting again.',
            frontendUrl
          )
        );
      return;
    }

    const redirectUri = resolveCallbackUrl(req, env.SLACK_REDIRECT_URI, '/api/slack/callback');
    await exchangeSlackCode(userId, code, redirectUri);
    res.redirect(`${frontendUrl}/dashboard?slack=connected`);
  } catch (err) {
    const msg = err instanceof AppError ? err.message : 'Slack OAuth failed. Please try again.';
    res.status(400).send(renderSlackErrorHtml(msg, frontendUrl));
  }
});

slackRouter.get('/status', requireAuth, async (req, res, next) => {
  try {
    const status = await getSlackStatus(req.user!.userId);
    res.json(status);
  } catch (err) {
    next(err);
  }
});

slackRouter.delete('/disconnect', requireAuth, async (req, res, next) => {
  try {
    await disconnectSlack(req.user!.userId);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
