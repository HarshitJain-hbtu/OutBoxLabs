import path from 'path';
import dotenv from 'dotenv';
import { z } from 'zod';

if (!process.env.VERCEL) {
  dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
  dotenv.config();
}

function vercelOrigin(): string | undefined {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  return host ? `https://${host}` : undefined;
}

function defaultFrontendUrl(): string {
  return vercelOrigin() ?? 'http://localhost:5173';
}

function defaultGoogleRedirectUri(): string {
  const origin = vercelOrigin();
  return origin ? `${origin}/auth/google/callback` : 'http://localhost:4000/auth/google/callback';
}

const optionalUrlOrEmpty = z
  .string()
  .trim()
  .optional()
  .default('')
  .transform((val) => {
    if (!val) return '';
    try {
      new URL(val);
      return val;
    } catch {
      return '';
    }
  });

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_URL: z.string().trim().default(''),
  DIRECT_URL: z.string().trim().default(''),
  REDIS_URL: z.string().trim().default(''),
  ELASTIC_URL: optionalUrlOrEmpty,
  ELASTIC_API_KEY: z.string().trim().default(''),
  JWT_SECRET: z.string().default(''),
  FRONTEND_URL: z
    .string()
    .trim()
    .optional()
    .transform((val) => {
      if (val) {
        try {
          new URL(val);
          return val.replace(/\/+$/, '');
        } catch {
          // fall through to default
        }
      }
      return defaultFrontendUrl();
    }),
  GOOGLE_CLIENT_ID: z.string().trim().default(''),
  GOOGLE_CLIENT_SECRET: z.string().trim().default(''),
  GOOGLE_REDIRECT_URI: z
    .string()
    .trim()
    .optional()
    .transform((val) => {
      if (val) {
        try {
          new URL(val);
          return val;
        } catch {
          // fall through to default
        }
      }
      return defaultGoogleRedirectUri();
    }),
  SLACK_CLIENT_ID: z.string().trim().default(''),
  SLACK_CLIENT_SECRET: z.string().trim().default(''),
  SLACK_REDIRECT_URI: optionalUrlOrEmpty,
  WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(50).default(5),
  MIN_DELAY_BETWEEN_EMAILS_MS: z.coerce.number().int().min(100).default(2000),
  MAX_EMAILS_PER_HOUR_PER_SENDER: z.coerce.number().int().min(1).default(100),
  SENDER_COUNT: z.coerce.number().int().min(1).max(20).default(3),
  LOAD_TEST_USER_EMAIL: z.string().email().optional().or(z.literal('')),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
}

export const env = parsed.success
  ? parsed.data
  : envSchema.parse({
      NODE_ENV: process.env.NODE_ENV === 'production' || process.env.NODE_ENV === 'test'
        ? process.env.NODE_ENV
        : 'development',
    });

export function isLocalhostUrl(urlStr: string): boolean {
  try {
    const { hostname } = new URL(urlStr);
    return hostname === 'localhost' || hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

export function getMissingCoreEnv(): string[] {
  const missing: string[] = [];
  if (!env.DATABASE_URL) missing.push('DATABASE_URL');
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 16) missing.push('JWT_SECRET (min 16 chars)');
  return missing;
}

export function assertServerEnv(requireRedis = true): void {
  const missing = getMissingCoreEnv();
  if (requireRedis && !env.REDIS_URL) missing.push('REDIS_URL');
  if (missing.length > 0) {
    console.error('Missing required environment configuration:', missing);
    process.exit(1);
  }
}
