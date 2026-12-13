import { Router } from 'express';
import { env } from '../../config/env';
import { AUTH_COOKIE_NAME, requireAuth, signAuthToken } from '../../middleware/auth';
import {
  getGoogleAuthUrl,
  getUserById,
  handleGoogleCallback,
  verifyOAuthState,
} from './auth.service';

export const authRouter = Router();

authRouter.get('/google', (_req, res) => {
  res.redirect(getGoogleAuthUrl());
});

authRouter.get('/google/callback', async (req, res, next) => {
  try {
    const code = req.query.code as string | undefined;
    const state = req.query.state as string | undefined;

    if (!code || !state) {
      res.redirect(`${env.FRONTEND_URL}/login?error=oauth_missing_params`);
      return;
    }

    verifyOAuthState(state);
    const user = await handleGoogleCallback(code);

    const token = signAuthToken({
      userId: user.id,
      email: user.email,
      name: user.name,
    });

    res.cookie(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.redirect(`${env.FRONTEND_URL}/dashboard`);
  } catch (err) {
    next(err);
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

authRouter.post('/logout', (_req, res) => {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
  });
  res.json({ ok: true });
});
