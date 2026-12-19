import { Controller, Post, Get, Body, UseGuards, Request, Req, Res, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as Express from 'express';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from './auth.service.js';
import { RegisterDto, LoginDto } from './dto/auth.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { setAuthCookies, clearAuthCookies } from './auth-cookies.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  @Post('register')
  @ApiOperation({ summary: 'Đăng ký tài khoản mới' })
  async register(@Body() dto: RegisterDto, @Res({ passthrough: true }) res: Express.Response) {
    const result = await this.authService.register(dto);
    setAuthCookies(res, this.configService, result.access_token, result.refresh_token);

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
    setAuthCookies(res, this.configService, result.access_token, result.refresh_token);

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
    setAuthCookies(res, this.configService, result.access_token, result.refresh_token);

    return {
      message: result.message,
      access_token: result.access_token,
    };
  }

  @Post('logout')
  @ApiOperation({ summary: 'Đăng xuất - xóa cookie' })
  async logout(@Res({ passthrough: true }) res: Express.Response) {
    clearAuthCookies(res);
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
