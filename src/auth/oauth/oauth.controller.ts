import { Controller, Get, Param, Query, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { OAuthFlowError, OAuthService } from './oauth.service.js';
import { setAuthCookies } from '../auth-cookies.js';

@ApiTags('auth')
@Controller('auth/oauth')
export class OAuthController {
  constructor(
    private readonly oauthService: OAuthService,
    private readonly configService: ConfigService,
  ) {}

  @Get('providers')
  @ApiOperation({ summary: 'Danh sách provider OAuth đang được bật (Google, Facebook, GitHub)' })
  getProviders() {
    return this.oauthService.getEnabledProviders();
  }

  @Get(':provider')
  @ApiOperation({ summary: 'Chuyển hướng tới trang đăng nhập OAuth của provider' })
  async start(
    @Param('provider') provider: string,
    @Query('returnTo') returnTo: string | undefined,
    @Res() res: Response,
  ) {
    try {
      const authUrl = await this.oauthService.createAuthorizationUrl(provider, returnTo);
      return res.redirect(302, authUrl);
    } catch {
      const frontendUrl = this.oauthService.getFrontendUrl();
      return res.redirect(302, `${frontendUrl}/auth/callback?error=provider_disabled`);
    }
  }

  @Get(':provider/callback')
  @ApiOperation({ summary: 'Nhận callback OAuth và thiết lập cookie đăng nhập' })
  async callback(
    @Param('provider') provider: string,
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') providerError: string | undefined,
    @Res() res: Response,
  ) {
    const frontendUrl = this.oauthService.getFrontendUrl();
    if (providerError) {
      return res.redirect(302, `${frontendUrl}/auth/callback?error=access_denied`);
    }

    try {
      const result = await this.oauthService.handleCallback(provider, code, state);
      setAuthCookies(res, this.configService, result.access_token, result.refresh_token);
      const next = encodeURIComponent(result.returnTo || '/');
      return res.redirect(302, `${frontendUrl}/auth/callback?next=${next}`);
    } catch (err) {
      const codeParam = err instanceof OAuthFlowError ? err.code : 'oauth_failed';
      return res.redirect(
        302,
        `${frontendUrl}/auth/callback?error=${encodeURIComponent(codeParam)}`,
      );
    }
  }
}
