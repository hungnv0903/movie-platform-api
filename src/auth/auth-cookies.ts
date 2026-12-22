import type { CookieOptions, Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { parseDurationMs } from '../config/env.js';

const DEFAULT_ACCESS_TTL_MS = 15 * 60 * 1000;
const DEFAULT_REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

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
) {
  const base = resolveBaseCookieOptions();
  const accessMaxAge = parseDurationMs(
    configService.get<string>('JWT_ACCESS_TOKEN_EXPIRES_IN'),
    DEFAULT_ACCESS_TTL_MS,
  );
  const refreshMaxAge = parseDurationMs(
    configService.get<string>('JWT_REFRESH_TOKEN_EXPIRES_IN'),
    DEFAULT_REFRESH_TTL_MS,
  );

  res.cookie('access_token', accessToken, { ...base, maxAge: accessMaxAge });
  res.cookie('refresh_token', refreshToken, { ...base, maxAge: refreshMaxAge });
}

export function clearAuthCookies(res: Response) {
  const base = resolveBaseCookieOptions();
  res.clearCookie('access_token', base);
  res.clearCookie('refresh_token', base);
}
