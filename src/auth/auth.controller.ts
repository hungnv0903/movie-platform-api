import { Controller, Post, Get, Body, UseGuards, Request, Req, Res, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as Express from 'express';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from './auth.service.js';
import { RegisterDto, LoginDto } from './dto/auth.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { parseDurationMs } from '../config/env.js';

const DEFAULT_ACCESS_TTL_MS = 15 * 60 * 1000;
const DEFAULT_REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  private setAuthCookies(res: Express.Response, accessToken: string, refreshToken: string) {
    const isProd = process.env.NODE_ENV === 'production';
    const accessMaxAge = parseDurationMs(
      this.configService.get<string>('JWT_ACCESS_TOKEN_EXPIRES_IN'),
      DEFAULT_ACCESS_TTL_MS,
    );
    const refreshMaxAge = parseDurationMs(
      this.configService.get<string>('JWT_REFRESH_TOKEN_EXPIRES_IN'),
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

  @Post('register')
  @ApiOperation({ summary: 'Đăng ký tài khoản mới' })
  async register(@Body() dto: RegisterDto, @Res({ passthrough: true }) res: Express.Response) {
    const result = await this.authService.register(dto);
    this.setAuthCookies(res, result.access_token, result.refresh_token);

    return {
      message: result.message,
      access_token: result.access_token,
      user: result.user,
    };
  }

  @Post('login')
  @ApiOperation({ summary: 'Đăng nhập và lấy JWT Token' })
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Express.Response) {
    const result = await this.authService.login(dto);
    this.setAuthCookies(res, result.access_token, result.refresh_token);

    return {
      message: result.message,
      access_token: result.access_token,
      user: result.user,
    };
  }

  @Post('refresh')
  @ApiOperation({ summary: 'Làm mới Access Token bằng Refresh Token' })
  async refresh(
    @Body() dto: RefreshTokenDto,
    @Req() req: Express.Request,
    @Res({ passthrough: true }) res: Express.Response,
  ) {
    const token = dto.refresh_token || (req as any).cookies?.refresh_token;
    if (!token) {
      throw new UnauthorizedException('Không tìm thấy refresh token');
    }

    const result = await this.authService.refresh({ refresh_token: token });
    this.setAuthCookies(res, result.access_token, result.refresh_token);

    return {
      message: result.message,
      access_token: result.access_token,
    };
  }

  @Post('logout')
  @ApiOperation({ summary: 'Đăng xuất - xóa cookie' })
  async logout(@Res({ passthrough: true }) res: Express.Response) {
    const isProd = process.env.NODE_ENV === 'production';
    res.clearCookie('access_token', { httpOnly: true, secure: isProd, sameSite: 'lax' });
    res.clearCookie('refresh_token', { httpOnly: true, secure: isProd, sameSite: 'lax' });
    return { message: 'Đăng xuất thành công' };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy thông tin người dùng hiện tại (Yêu cầu đăng nhập)' })
  getProfile(@Request() req: { user: { userId: string } }) {
    return this.authService.getProfile(req.user.userId);
  }
}
