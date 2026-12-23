import { describe, expect, it } from 'vitest';
import type { Request } from 'express';
import { extractJwtFromRequest } from './jwt.strategy.js';

describe('extractJwtFromRequest', () => {
  it('prefers Authorization Bearer header over access_token cookie', () => {
    const req = {
      headers: { authorization: 'Bearer admin-token' },
      cookies: { access_token: 'user-cookie-token' },
    } as unknown as Request;
    expect(extractJwtFromRequest(req)).toBe('admin-token');
  });

  it('falls back to access_token cookie when no Bearer header is present', () => {
    const req = {
      headers: {},
      cookies: { access_token: 'user-cookie-token', admin_access_token: 'admin-cookie-token' },
    } as unknown as Request;
    expect(extractJwtFromRequest(req)).toBe('user-cookie-token');
  });

  it('uses admin_access_token cookie when X-Auth-Client is admin', () => {
    const req = {
      headers: { 'x-auth-client': 'admin' },
      cookies: { access_token: 'user-cookie-token', admin_access_token: 'admin-cookie-token' },
    } as unknown as Request;
    expect(extractJwtFromRequest(req)).toBe('admin-cookie-token');
  });

  it('does not fall back to web access_token cookie for admin scope', () => {
    const req = {
      headers: { 'x-auth-client': 'admin' },
      cookies: { access_token: 'user-cookie-token' },
    } as unknown as Request;
    expect(extractJwtFromRequest(req)).toBeNull();
  });

  it('returns null when neither Bearer header nor cookie is present', () => {
    const req = { headers: {}, cookies: {} } as unknown as Request;
    expect(extractJwtFromRequest(req)).toBeNull();
  });
});
