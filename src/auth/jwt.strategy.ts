import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-jwt';
import { Request } from 'express';
import { getAuthCookieNames, resolveAuthClientScope } from './auth-cookies.js';

export function extractJwtFromRequest(req: Request): string | null {
  // Ưu tiên Authorization Bearer header trước (tránh xung đột cookie khi cùng trình duyệt
  // mở đồng thời Web phim với tài khoản user và Admin CMS với tài khoản admin trên cùng API domain).
  const authHeader = req.headers?.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.substring(7).trim();
    if (bearerToken) return bearerToken;
  }
  const scope = resolveAuthClientScope(req);
  const cookieNames = getAuthCookieNames(scope);
  const cookieToken = req.cookies?.[cookieNames.access];
  if (cookieToken) return cookieToken;
  return null;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(configService: ConfigService) {
    super({
      jwtFromRequest: extractJwtFromRequest,
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: { sub: string; email: string; role: string }) {
    return { userId: payload.sub, sub: payload.sub, email: payload.email, role: payload.role };
  }
}
