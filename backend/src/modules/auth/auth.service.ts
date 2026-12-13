import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../middleware/errorHandler';

interface GoogleTokenResponse {
  access_token: string;
  id_token?: string;
}

interface GoogleUserInfo {
  sub: string;
  name: string;
  email: string;
  picture?: string;
}

export function getGoogleAuthUrl(): string {
  const state = jwt.sign({ nonce: crypto.randomBytes(16).toString('hex') }, env.JWT_SECRET, {
    expiresIn: '10m',
  });
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: env.GOOGLE_REDIRECT_URI,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'online',
    prompt: 'select_account',
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export function verifyOAuthState(state: string): void {
  try {
    jwt.verify(state, env.JWT_SECRET);
  } catch {
    throw new AppError(400, 'INVALID_STATE', 'Invalid or expired OAuth state');
  }
}

export async function handleGoogleCallback(code: string) {
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: env.GOOGLE_REDIRECT_URI,
      grant_type: 'authorization_code',
    }),
  });

  if (!tokenRes.ok) {
    throw new AppError(401, 'OAUTH_FAILED', 'Failed to exchange Google authorization code');
  }

  const tokens = (await tokenRes.json()) as GoogleTokenResponse;
  const userRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });

  if (!userRes.ok) {
    throw new AppError(401, 'OAUTH_FAILED', 'Failed to fetch Google user profile');
  }

  const profile = (await userRes.json()) as GoogleUserInfo;

  return prisma.user.upsert({
    where: { googleId: profile.sub },
    update: {
      name: profile.name,
      email: profile.email,
      avatar: profile.picture ?? null,
    },
    create: {
      googleId: profile.sub,
      name: profile.name,
      email: profile.email,
      avatar: profile.picture ?? null,
    },
  });
}

export async function getUserById(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, avatar: true, createdAt: true },
  });
}
