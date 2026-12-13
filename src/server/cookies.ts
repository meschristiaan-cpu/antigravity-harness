import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { CookieOptions } from 'express';

export const SESSION_COOKIE_NAME = 'dossier_session';

export function resolveCookieSecret(providedSecret?: string): string {
  if (typeof providedSecret === 'string' && providedSecret.trim().length >= 16) {
    return providedSecret;
  }
  const envSecret = process.env.SESSION_COOKIE_SECRET;
  if (typeof envSecret === 'string' && envSecret.trim().length >= 16) {
    return envSecret;
  }
  return randomBytes(32).toString('hex');
}

export function signSessionCookie(token: string, secret: string): string {
  const signature = createHmac('sha256', secret).update(token).digest('base64url');
  return `${token}.${signature}`;
}

export function verifySessionCookie(cookieValue: string, secret: string): string | null {
  if (typeof cookieValue !== 'string' || cookieValue.length === 0) {
    return null;
  }

  const parts = cookieValue.split('.');
  if (parts.length !== 2) {
    return null;
  }

  const [token, providedSignature] = parts;
  if (!token || !providedSignature) {
    return null;
  }

  const expectedBuf = createHmac('sha256', secret).update(token).digest();
  const providedBuf = Buffer.from(providedSignature, 'base64url');

  if (
    providedBuf.length !== expectedBuf.length ||
    providedBuf.toString('base64url') !== providedSignature
  ) {
    return null;
  }

  if (!timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  return token;
}

export function getSessionCookieOptions(options: {
  secureCookie?: boolean;
  expiresAt?: string;
}): CookieOptions {
  const secure = options.secureCookie ?? process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    sameSite: 'strict',
    path: '/',
    secure,
    ...(options.expiresAt ? { expires: new Date(options.expiresAt) } : {}),
  };
}

export function getClearSessionCookieOptions(options?: {
  secureCookie?: boolean;
}): CookieOptions {
  const secure = options?.secureCookie ?? process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    sameSite: 'strict',
    path: '/',
    secure,
  };
}
