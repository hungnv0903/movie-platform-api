import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OAuthFlowError, OAuthService } from './oauth.service.js';

function makeConfig(map: Record<string, string>) {
  return {
    get: vi.fn((key: string) => map[key]),
  };
}

describe('OAuthService', () => {
  let userModel: {
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
  };
  let authService: {
    issueTokensForUser: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    userModel = {
      findOne: vi.fn(),
      create: vi.fn(),
    };
    authService = {
      issueTokensForUser: vi.fn().mockReturnValue({
        access_token: 'jwt-access',
        refresh_token: 'jwt-refresh',
      }),
    };
  });

  it('lists only providers configured with real credentials (ignores placeholders)', () => {
    const config = makeConfig({
      GOOGLE_CLIENT_ID: 'g-id',
      GOOGLE_CLIENT_SECRET: 'g-secret',
      GITHUB_CLIENT_ID: '<github-client-id>',
      GITHUB_CLIENT_SECRET: '<github-client-secret>',
      FACEBOOK_APP_ID: '',
      FACEBOOK_APP_SECRET: '',
    });

    const service = new OAuthService(userModel as never, authService as never, config as never);
    expect(service.getEnabledProviders().providers).toEqual([{ id: 'google', name: 'Google' }]);
  });

  it('rejects unsupported or unconfigured provider on createAuthorizationUrl', async () => {
    const config = makeConfig({});
    const service = new OAuthService(userModel as never, authService as never, config as never);

    await expect(service.createAuthorizationUrl('twitter')).rejects.toThrow(BadRequestException);
    await expect(service.createAuthorizationUrl('google')).rejects.toThrow(BadRequestException);
  });

  it('generates Google authorization URL with state and PKCE challenge', async () => {
    const config = makeConfig({
      GOOGLE_CLIENT_ID: 'g-id',
      GOOGLE_CLIENT_SECRET: 'g-secret',
      BACKEND_PUBLIC_URL: 'http://localhost:3000',
    });
    const service = new OAuthService(userModel as never, authService as never, config as never);
    const url = new URL(await service.createAuthorizationUrl('google', '/phim/test'));

    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(url.searchParams.get('client_id')).toBe('g-id');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('state')).toBeTruthy();
  });

  it('rejects callback with invalid state', async () => {
    const config = makeConfig({
      GOOGLE_CLIENT_ID: 'g-id',
      GOOGLE_CLIENT_SECRET: 'g-secret',
    });
    const service = new OAuthService(userModel as never, authService as never, config as never);

    await expect(service.handleCallback('google', 'code123', 'bad-state')).rejects.toThrow(
      OAuthFlowError,
    );
  });

  it('requires email when provider does not supply one (e.g. Facebook)', async () => {
    const service = new OAuthService(
      userModel as never,
      authService as never,
      makeConfig({}) as never,
    );

    await expect(
      service.findOrCreateOAuthUser({
        provider: 'facebook',
        providerId: 'fb-1',
        email: undefined,
        emailVerified: false,
      }),
    ).rejects.toMatchObject({ code: 'email_required' });
  });

  it('refuses to auto-link an existing email when provider email is unverified', async () => {
    userModel.findOne
      .mockReturnValueOnce({ exec: vi.fn().mockResolvedValue(null) })
      .mockReturnValueOnce({
        exec: vi.fn().mockResolvedValue({
          _id: 'u1',
          email: 'user@example.com',
          is_active: true,
          auth_providers: [],
        }),
      });

    const service = new OAuthService(
      userModel as never,
      authService as never,
      makeConfig({}) as never,
    );

    await expect(
      service.findOrCreateOAuthUser({
        provider: 'github',
        providerId: 'gh-1',
        email: 'user@example.com',
        emailVerified: false,
      }),
    ).rejects.toMatchObject({ code: 'email_unverified' });
  });

  it('auto-links verified provider to existing active user', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const existing = {
      _id: 'u1',
      email: 'alice@example.com',
      name: '',
      avatar: '',
      is_active: true,
      email_verified: false,
      auth_providers: [] as unknown[],
      save,
    };
    userModel.findOne
      .mockReturnValueOnce({ exec: vi.fn().mockResolvedValue(null) })
      .mockReturnValueOnce({ exec: vi.fn().mockResolvedValue(existing) });

    const service = new OAuthService(
      userModel as never,
      authService as never,
      makeConfig({}) as never,
    );
    const user = await service.findOrCreateOAuthUser({
      provider: 'google',
      providerId: 'g-123',
      email: 'Alice@Example.com',
      emailVerified: true,
      name: 'Alice',
      avatar: 'https://example.com/a.png',
    });

    expect(user).toBe(existing);
    expect(existing.auth_providers).toHaveLength(1);
    expect(existing.email_verified).toBe(true);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('creates a new user with role=user when no match exists', async () => {
    userModel.findOne
      .mockReturnValueOnce({ exec: vi.fn().mockResolvedValue(null) })
      .mockReturnValueOnce({ exec: vi.fn().mockResolvedValue(null) })
      .mockReturnValueOnce({
        select: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(null) }),
      });
    userModel.create.mockImplementation(async (doc) => ({ _id: 'new-id', ...doc }));

    const service = new OAuthService(
      userModel as never,
      authService as never,
      makeConfig({}) as never,
    );
    const created = await service.findOrCreateOAuthUser({
      provider: 'github',
      providerId: 'gh-99',
      email: 'bob@example.com',
      emailVerified: true,
      name: 'Bob Dev',
      avatar: 'https://example.com/b.png',
    });

    expect(created.role).toBe('user');
    expect(created.email).toBe('bob@example.com');
    expect(userModel.create).toHaveBeenCalledTimes(1);
  });
});
