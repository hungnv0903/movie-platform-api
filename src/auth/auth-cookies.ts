import type { Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { parseDurationMs } from '../config/env.js';

const DEFAULT_ACCESS_TTL_MS = 15 * 60 * 1000;
const DEFAULT_REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function setAuthCookies(
  res: Response,
  configService: ConfigService,
  accessToken: string,
  refreshToken: string,
) {
  const isProd = process.env.NODE_ENV === 'production';
  const accessMaxAge = parseDurationMs(
    configService.get<string>('JWT_ACCESS_TOKEN_EXPIRES_IN'),
    DEFAULT_ACCESS_TTL_MS,
  );
  const refreshMaxAge = parseDurationMs(
    configService.get<string>('JWT_REFRESH_TOKEN_EXPIRES_IN'),
    DEFAULT_REFRESH_TTL_MS,
  );

  res.cookie('access_token', accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    maxAge: accessMaxAge,
  });
  res.cookie('refresh_token', refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    maxAge: refreshMaxAge,
  });
}

export function clearAuthCookies(res: Response) {
  const isProd = process.env.NODE_ENV === 'production';
  res.clearCookie('access_token', { httpOnly: true, secure: isProd, sameSite: 'lax' });
  res.clearCookie('refresh_token', { httpOnly: true, secure: isProd, sameSite: 'lax' });
}
