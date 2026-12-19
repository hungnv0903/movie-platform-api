import crypto from 'node:crypto';
import axios from 'axios';
import { BadRequestException, Inject, Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { Model } from 'mongoose';
import { User, type OAuthProviderName } from '../../schemas/user.schema.js';
import { AuthService } from '../auth.service.js';
import { safeCacheDel, safeCacheGet, safeCacheSet } from '../../utils/cache.js';

export const OAUTH_PROVIDERS: readonly OAuthProviderName[] = ['google', 'facebook', 'github'];
const STATE_TTL_SECONDS = 300;

export interface OAuthProfile {
  provider: OAuthProviderName;
  providerId: string;
  email?: string;
  emailVerified: boolean;
  name?: string;
  avatar?: string;
}

export interface StoredOAuthState {
  provider: OAuthProviderName;
  returnTo: string;
  codeVerifier?: string;
  expiresAt: number;
}

export class OAuthFlowError extends Error {
  constructor(
    public readonly code: string,
    message?: string,
  ) {
    super(message || code);
  }
}

interface ProviderConfig {
  id: OAuthProviderName;
  name: string;
  clientId: string;
  clientSecret: string;
}

function isConfiguredValue(val: string | undefined): val is string {
  if (!val) return false;
  const trimmed = val.trim();
  return Boolean(trimmed) && !/^<.*>$/.test(trimmed);
}

function sanitizeReturnTo(raw?: string): string {
  if (!raw || typeof raw !== 'string') return '/';
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return '/';
  }
  return trimmed.slice(0, 300);
}

function slugifyUsername(input: string): string {
  const base = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 20);
  return base || 'user';
}

@Injectable()
export class OAuthService {
  private readonly memoryState = new Map<string, StoredOAuthState>();

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
    @Optional() @Inject(CACHE_MANAGER) private readonly cacheManager?: Cache,
  ) {}

  getFrontendUrl(): string {
    return (this.configService.get<string>('FRONTEND_URL') || 'http://localhost:3005').replace(
      /\/+$/,
      '',
    );
  }

  getBackendPublicUrl(): string {
    const port = this.configService.get<string>('PORT') || '3000';
    return (
      this.configService.get<string>('BACKEND_PUBLIC_URL') || `http://localhost:${port}`
    ).replace(/\/+$/, '');
  }

  getRedirectUri(provider: OAuthProviderName): string {
    return `${this.getBackendPublicUrl()}/auth/oauth/${provider}/callback`;
  }

  private getProviderConfig(provider: OAuthProviderName): ProviderConfig | null {
    if (provider === 'google') {
      const clientId = this.configService.get<string>('GOOGLE_CLIENT_ID');
      const clientSecret = this.configService.get<string>('GOOGLE_CLIENT_SECRET');
      if (isConfiguredValue(clientId) && isConfiguredValue(clientSecret)) {
        return { id: 'google', name: 'Google', clientId, clientSecret };
      }
      return null;
    }

    if (provider === 'facebook') {
      const clientId = this.configService.get<string>('FACEBOOK_APP_ID');
      const clientSecret = this.configService.get<string>('FACEBOOK_APP_SECRET');
      if (isConfiguredValue(clientId) && isConfiguredValue(clientSecret)) {
        return { id: 'facebook', name: 'Facebook', clientId, clientSecret };
      }
      return null;
    }

    if (provider === 'github') {
      const clientId = this.configService.get<string>('GITHUB_CLIENT_ID');
      const clientSecret = this.configService.get<string>('GITHUB_CLIENT_SECRET');
      if (isConfiguredValue(clientId) && isConfiguredValue(clientSecret)) {
        return { id: 'github', name: 'GitHub', clientId, clientSecret };
      }
      return null;
    }

    return null;
  }

  getEnabledProviders() {
    const providers = OAUTH_PROVIDERS.map((id) => this.getProviderConfig(id))
      .filter((cfg): cfg is ProviderConfig => cfg !== null)
      .map(({ id, name }) => ({ id, name }));
    return { providers };
  }

  private assertProvider(raw: string): OAuthProviderName {
    if (!OAUTH_PROVIDERS.includes(raw as OAuthProviderName)) {
      throw new BadRequestException(`Provider không được hỗ trợ: ${raw}`);
    }
    return raw as OAuthProviderName;
  }

  private async saveState(state: string, data: StoredOAuthState): Promise<void> {
    this.pruneMemoryState();
    this.memoryState.set(state, data);
    await safeCacheSet(this.cacheManager, `oauth:state:${state}`, data, STATE_TTL_SECONDS);
  }

  private async consumeState(state: string): Promise<StoredOAuthState | null> {
    this.pruneMemoryState();
    const cacheKey = `oauth:state:${state}`;
    const cached = await safeCacheGet<StoredOAuthState>(this.cacheManager, cacheKey);
    if (cached) {
      await safeCacheDel(this.cacheManager, cacheKey);
      this.memoryState.delete(state);
      return cached;
    }
    const local = this.memoryState.get(state) || null;
    this.memoryState.delete(state);
    if (local && local.expiresAt < Date.now()) {
      return null;
    }
    return local;
  }

  private pruneMemoryState() {
    const now = Date.now();
    for (const [key, value] of this.memoryState.entries()) {
      if (value.expiresAt < now) {
        this.memoryState.delete(key);
      }
    }
  }

  async createAuthorizationUrl(rawProvider: string, returnTo?: string): Promise<string> {
    const provider = this.assertProvider(rawProvider);
    const cfg = this.getProviderConfig(provider);
    if (!cfg) {
      throw new BadRequestException(`Đăng nhập bằng ${provider} chưa được cấu hình`);
    }

    const state = crypto.randomBytes(24).toString('hex');
    const safeReturnTo = sanitizeReturnTo(returnTo);
    const redirectUri = this.getRedirectUri(provider);
    const expiresAt = Date.now() + STATE_TTL_SECONDS * 1000;

    if (provider === 'google') {
      const codeVerifier = crypto.randomBytes(32).toString('base64url');
      const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
      await this.saveState(state, { provider, returnTo: safeReturnTo, codeVerifier, expiresAt });

      const params = new URLSearchParams({
        client_id: cfg.clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'openid email profile',
        state,
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
        prompt: 'select_account',
      });
      return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
    }

    await this.saveState(state, { provider, returnTo: safeReturnTo, expiresAt });

    if (provider === 'github') {
      const params = new URLSearchParams({
        client_id: cfg.clientId,
        redirect_uri: redirectUri,
        scope: 'read:user user:email',
        state,
      });
      return `https://github.com/login/oauth/authorize?${params.toString()}`;
    }

    // facebook
    const params = new URLSearchParams({
      client_id: cfg.clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'public_profile,email',
      state,
    });
    return `https://www.facebook.com/v20.0/dialog/oauth?${params.toString()}`;
  }

  async exchangeCodeForProfile(
    provider: OAuthProviderName,
    code: string,
    codeVerifier?: string,
  ): Promise<OAuthProfile> {
    const cfg = this.getProviderConfig(provider);
    if (!cfg) {
      throw new OAuthFlowError('provider_disabled', `Provider ${provider} chưa được cấu hình`);
    }
    const redirectUri = this.getRedirectUri(provider);

    if (provider === 'google') {
      const tokenBody = new URLSearchParams({
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
      });
      if (codeVerifier) tokenBody.set('code_verifier', codeVerifier);

      const tokenRes = await axios.post<{ access_token?: string }>(
        'https://oauth2.googleapis.com/token',
        tokenBody.toString(),
        {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          timeout: 15000,
        },
      );
      const accessToken = tokenRes.data?.access_token;
      if (!accessToken) throw new OAuthFlowError('token_exchange_failed');

      const profileRes = await axios.get<{
        sub: string;
        email?: string;
        email_verified?: boolean;
        name?: string;
        picture?: string;
      }>('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
        timeout: 15000,
      });
      const p = profileRes.data;
      return {
        provider: 'google',
        providerId: String(p.sub),
        email: p.email?.toLowerCase(),
        emailVerified: Boolean(p.email_verified),
        name: p.name,
        avatar: p.picture,
      };
    }

    if (provider === 'github') {
      const tokenRes = await axios.post<{ access_token?: string }>(
        'https://github.com/login/oauth/access_token',
        {
          client_id: cfg.clientId,
          client_secret: cfg.clientSecret,
          code,
          redirect_uri: redirectUri,
        },
        {
          headers: { Accept: 'application/json' },
          timeout: 15000,
        },
      );
      const accessToken = tokenRes.data?.access_token;
      if (!accessToken) throw new OAuthFlowError('token_exchange_failed');

      const ghHeaders = {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/vnd.github+json',
      };
      const [userRes, emailsRes] = await Promise.all([
        axios.get<{ id: number; login: string; name?: string; email?: string; avatar_url?: string }>(
          'https://api.github.com/user',
          { headers: ghHeaders, timeout: 15000 },
        ),
        axios
          .get<Array<{ email: string; primary: boolean; verified: boolean }>>(
            'https://api.github.com/user/emails',
            { headers: ghHeaders, timeout: 15000 },
          )
          .catch(() => ({ data: [] as Array<{ email: string; primary: boolean; verified: boolean }> })),
      ]);

      const emails = Array.isArray(emailsRes.data) ? emailsRes.data : [];
      const primaryVerified = emails.find((e) => e.primary && e.verified);
      const anyVerified = emails.find((e) => e.verified);
      const chosen = primaryVerified || anyVerified;
      const email = (chosen?.email || userRes.data.email || undefined)?.toLowerCase();
      const emailVerified = Boolean(chosen?.verified);

      return {
        provider: 'github',
        providerId: String(userRes.data.id),
        email,
        emailVerified,
        name: userRes.data.name || userRes.data.login,
        avatar: userRes.data.avatar_url,
      };
    }

    // facebook
    const tokenRes = await axios.get<{ access_token?: string }>(
      'https://graph.facebook.com/v20.0/oauth/access_token',
      {
        params: {
          client_id: cfg.clientId,
          client_secret: cfg.clientSecret,
          redirect_uri: redirectUri,
          code,
        },
        timeout: 15000,
      },
    );
    const accessToken = tokenRes.data?.access_token;
    if (!accessToken) throw new OAuthFlowError('token_exchange_failed');

    const profileRes = await axios.get<{
      id: string;
      name?: string;
      email?: string;
      picture?: { data?: { url?: string } };
    }>('https://graph.facebook.com/v20.0/me', {
      params: {
        fields: 'id,name,email,picture.type(large)',
        access_token: accessToken,
      },
      timeout: 15000,
    });
    const fb = profileRes.data;
    return {
      provider: 'facebook',
      providerId: String(fb.id),
      email: fb.email?.toLowerCase(),
      emailVerified: Boolean(fb.email),
      name: fb.name,
      avatar: fb.picture?.data?.url,
    };
  }

  private async generateUniqueUsername(profile: OAuthProfile): Promise<string> {
    const seed = profile.name || profile.email?.split('@')[0] || profile.provider;
    const base = slugifyUsername(seed);
    let candidate = base;
    for (let i = 0; i < 5; i++) {
      const exists = await this.userModel.findOne({ username: candidate }).select('_id').exec();
      if (!exists) return candidate;
      candidate = `${base}_${crypto.randomBytes(2).toString('hex')}`;
    }
    return `${base}_${Date.now().toString(36)}`;
  }

  async findOrCreateOAuthUser(profile: OAuthProfile) {
    if (!profile.email) {
      throw new OAuthFlowError('email_required');
    }
    const normalizedEmail = profile.email.toLowerCase().trim();

    // 1. Existing user already linked with this provider ID
    let user = await this.userModel
      .findOne({
        auth_providers: {
          $elemMatch: { provider: profile.provider, provider_id: profile.providerId },
        },
      })
      .exec();

    if (user) {
      if (user.is_active === false) {
        throw new OAuthFlowError('account_disabled');
      }
      return user;
    }

    // 2. Existing user with same email (only auto-link when email is verified by provider)
    const existingByEmail = await this.userModel.findOne({ email: normalizedEmail }).exec();
    if (existingByEmail) {
      if (existingByEmail.is_active === false) {
        throw new OAuthFlowError('account_disabled');
      }
      if (!profile.emailVerified) {
        throw new OAuthFlowError('email_unverified');
      }
      if (!Array.isArray(existingByEmail.auth_providers)) {
        existingByEmail.auth_providers = [];
      }
      existingByEmail.auth_providers.push({
        provider: profile.provider,
        provider_id: profile.providerId,
        email: normalizedEmail,
        linked_at: new Date(),
      });
      if (!existingByEmail.avatar && profile.avatar) {
        existingByEmail.avatar = profile.avatar;
      }
      if (!existingByEmail.name && profile.name) {
        existingByEmail.name = profile.name;
      }
      existingByEmail.email_verified = true;
      await existingByEmail.save();
      return existingByEmail;
    }

    // 3. Create a brand new user account (always role: 'user')
    const username = await this.generateUniqueUsername(profile);
    user = await this.userModel.create({
      username,
      email: normalizedEmail,
      name: profile.name || username,
      avatar: profile.avatar,
      email_verified: profile.emailVerified,
      role: 'user',
      is_active: true,
      auth_providers: [
        {
          provider: profile.provider,
          provider_id: profile.providerId,
          email: normalizedEmail,
          linked_at: new Date(),
        },
      ],
    });
    return user;
  }

  async handleCallback(rawProvider: string, code?: string, state?: string) {
    const provider = this.assertProvider(rawProvider);
    if (!code || !state) {
      throw new OAuthFlowError('missing_code_or_state');
    }

    const saved = await this.consumeState(state);
    if (!saved || saved.provider !== provider) {
      throw new OAuthFlowError('invalid_state');
    }

    const profile = await this.exchangeCodeForProfile(provider, code, saved.codeVerifier);
    const user = await this.findOrCreateOAuthUser(profile);
    const tokens = this.authService.issueTokensForUser(user);

    return {
      ...tokens,
      returnTo: saved.returnTo,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        name: user.name,
        avatar: user.avatar,
        role: user.role,
      },
    };
  }
}
