import { Request } from 'express';
import { env, isLocalhostUrl } from '../config/env';

export function getRequestOrigin(req: Request): string {
  const host = req.get('x-forwarded-host') || req.get('host');
  const proto = (req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim();
  return host ? `${proto}://${host}` : env.FRONTEND_URL;
}

export function resolveFrontendUrl(req: Request): string {
  const origin = getRequestOrigin(req);
  if (!isLocalhostUrl(origin) && isLocalhostUrl(env.FRONTEND_URL)) {
    return origin;
  }
  return env.FRONTEND_URL;
}

export function resolveCallbackUrl(req: Request, configuredUri: string, callbackPath: string): string {
  const origin = getRequestOrigin(req);
  if (configuredUri && !(!isLocalhostUrl(origin) && isLocalhostUrl(configuredUri))) {
    return configuredUri;
  }
  return `${origin}${callbackPath}`;
}
