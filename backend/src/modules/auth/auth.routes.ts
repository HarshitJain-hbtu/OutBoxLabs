import { Router } from 'express';
import { env } from '../../config/env';
import { logger } from '../../lib/logger';
import { resolveCallbackUrl, resolveFrontendUrl } from '../../lib/requestOrigin';
import { AUTH_COOKIE_NAME, requireAuth, signAuthToken } from '../../middleware/auth';
import { AppError } from '../../middleware/errorHandler';
import {
  getGoogleAuthUrl,
  getUserById,
  handleGoogleCallback,
  verifyOAuthState,
} from './auth.service';

export const authRouter = Router();

authRouter.get('/google', (req, res, next) => {
  try {
    const redirectUri = resolveCallbackUrl(req, env.GOOGLE_REDIRECT_URI, '/auth/google/callback');
    res.redirect(getGoogleAuthUrl(redirectUri));
  } catch (err) {
    next(err);
  }
});

authRouter.get('/google/callback', async (req, res) => {
  const frontendUrl = resolveFrontendUrl(req);
  try {
    const oauthError = req.query.error as string | undefined;
    if (oauthError) {
      res.redirect(`${frontendUrl}/login?error=${encodeURIComponent(oauthError)}`);
      return;
    }

    const code = req.query.code as string | undefined;
    const state = req.query.state as string | undefined;

    if (!code || !state) {
      res.redirect(`${frontendUrl}/login?error=oauth_missing_params`);
      return;
    }

    verifyOAuthState(state);
    const redirectUri = resolveCallbackUrl(req, env.GOOGLE_REDIRECT_URI, '/auth/google/callback');
    const user = await handleGoogleCallback(code, redirectUri);

    const token = signAuthToken({
      userId: user.id,
      email: user.email,
      name: user.name,
    });

    res.cookie(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: req.secure || env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.redirect(`${frontendUrl}/dashboard`);
  } catch (err) {
    logger.error({ err }, 'Google OAuth callback failed');
    const message =
      err instanceof AppError ? err.message : 'Google login failed. Please try again.';
    res.redirect(`${frontendUrl}/login?error=${encodeURIComponent(message)}`);
  }
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await getUserById(req.user!.userId);
    if (!user) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'User not found' } });
      return;
    }
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', (req, res) => {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: req.secure || env.NODE_ENV === 'production',
  });
  res.json({ ok: true });
});
