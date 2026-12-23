import type { CookieOptions, Request, Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { parseDurationMs } from '../config/env.js';

export type AuthClientScope = 'web' | 'admin';

const DEFAULT_ACCESS_TTL_MS = 15 * 60 * 1000;
const DEFAULT_REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function resolveAuthClientScope(req?: Request): AuthClientScope {
  const raw = req?.headers?.['x-auth-client'];
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim().toLowerCase();
  return value === 'admin' ? 'admin' : 'web';
}

export function getAuthCookieNames(scope: AuthClientScope = 'web') {
  return scope === 'admin'
    ? { access: 'admin_access_token', refresh: 'admin_refresh_token' }
    : { access: 'access_token', refresh: 'refresh_token' };
}

function resolveBaseCookieOptions(): CookieOptions {
  const isProd = process.env.NODE_ENV === 'production';
  const rawSameSite = (process.env.COOKIE_SAMESITE || 'lax').trim().toLowerCase();
  const sameSite: 'lax' | 'strict' | 'none' =
    rawSameSite === 'strict' || rawSameSite === 'none' ? rawSameSite : 'lax';
  const domain = process.env.COOKIE_DOMAIN?.trim() || undefined;
  const secure = sameSite === 'none' ? true : isProd;

  return {
    httpOnly: true,
    secure,
    sameSite,
    ...(domain ? { domain } : {}),
  };
}

export function setAuthCookies(
  res: Response,
  configService: ConfigService,
  accessToken: string,
  refreshToken: string,
  scope: AuthClientScope = 'web',
) {
  const base = resolveBaseCookieOptions();
  const names = getAuthCookieNames(scope);
  const accessMaxAge = parseDurationMs(
    configService.get<string>('JWT_ACCESS_TOKEN_EXPIRES_IN'),
    DEFAULT_ACCESS_TTL_MS,
  );
  const refreshMaxAge = parseDurationMs(
    configService.get<string>('JWT_REFRESH_TOKEN_EXPIRES_IN'),
    DEFAULT_REFRESH_TTL_MS,
  );

  res.cookie(names.access, accessToken, { ...base, maxAge: accessMaxAge });
  res.cookie(names.refresh, refreshToken, { ...base, maxAge: refreshMaxAge });
}

export function clearAuthCookies(res: Response, scope: AuthClientScope = 'web') {
  const base = resolveBaseCookieOptions();
  const names = getAuthCookieNames(scope);
  res.clearCookie(names.access, base);
  res.clearCookie(names.refresh, base);
}
