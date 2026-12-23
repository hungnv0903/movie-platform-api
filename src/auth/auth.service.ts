import { Injectable, UnauthorizedException, ConflictException, Inject } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { User } from '../schemas/user.schema.js';
import { RegisterDto, LoginDto } from './dto/auth.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private userModel: Model<User>,
    private jwtService: JwtService,
    @Inject('REFRESH_TOKEN_SERVICE') private refreshTokenService: JwtService,
  ) {}

  private generateTokens(payload: { sub: string; email: string; role: string }) {
    const access_token = this.jwtService.sign(payload);
    const refresh_token = this.refreshTokenService.sign(payload);
    return { access_token, refresh_token };
  }

  issueTokensForUser(user: { _id: { toString: () => string }; email: string; role: string }) {
    const payload = { sub: user._id.toString(), email: user.email, role: user.role };
    return this.generateTokens(payload);
  }

  async register(dto: RegisterDto) {
    // Kiểm tra email hoặc username đã tồn tại chưa
    const exists = await this.userModel.findOne({
      $or: [{ email: dto.email }, { username: dto.username }],
    });
    if (exists) {
      throw new ConflictException('Email hoặc tên đăng nhập đã tồn tại');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);
    const user = await this.userModel.create({
      username: dto.username,
      email: dto.email,
      password: hashedPassword,
    });

    const payload = { sub: user._id.toString(), email: user.email, role: user.role };
    const { access_token, refresh_token } = this.generateTokens(payload);

    return {
      message: 'Đăng ký thành công',
      access_token,
      refresh_token,
      user: { id: user._id, username: user.username, email: user.email, role: user.role },
    };
  }

  async login(dto: LoginDto) {
    const user = await this.userModel.findOne({ email: dto.email });
    if (!user) {
      throw new UnauthorizedException('Email hoặc mật khẩu không đúng');
    }

    if (user.is_active === false) {
      throw new UnauthorizedException('Tài khoản đã bị vô hiệu hóa');
    }

    if (!user.password) {
      const providers = (user.auth_providers || []).map((p) => p.provider);
      const label = providers.length > 0 ? providers.join(', ') : 'mạng xã hội';
      throw new UnauthorizedException(
        `Tài khoản này đăng nhập bằng ${label}. Vui lòng sử dụng nút đăng nhập tương ứng.`,
      );
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Email hoặc mật khẩu không đúng');
    }

    const payload = { sub: user._id.toString(), email: user.email, role: user.role };
    const { access_token, refresh_token } = this.generateTokens(payload);

    return {
      message: 'Đăng nhập thành công',
      access_token,
      refresh_token,
      user: { id: user._id, username: user.username, email: user.email, role: user.role },
    };
  }

  async refresh(dto: RefreshTokenDto) {
    if (!dto.refresh_token) {
      throw new UnauthorizedException('Refresh token không tồn tại');
    }
    try {
      const decoded = this.refreshTokenService.verify(dto.refresh_token) as {
        sub: string;
        email?: string;
        role?: string;
        iat?: number;
        exp?: number;
      };
      const { sub } = decoded;
      if (!sub) {
        throw new UnauthorizedException('Refresh token không hợp lệ hoặc đã hết hạn');
      }

      const user = await this.userModel.findById(sub).select('username email role is_active').exec();
      if (!user || user.is_active === false) {
        throw new UnauthorizedException('Tài khoản không tồn tại hoặc đã bị vô hiệu hóa');
      }

      const { access_token, refresh_token } = this.generateTokens({
        sub: user._id.toString(),
        email: user.email,
        role: user.role,
      });
      return {
        message: 'Làm mới token thành công',
        access_token,
        refresh_token,
        user: {
          id: user._id,
          username: user.username,
          email: user.email,
          role: user.role,
        },
      };
    } catch (err) {
      if (err instanceof UnauthorizedException) {
        throw err;
      }
      throw new UnauthorizedException('Refresh token không hợp lệ hoặc đã hết hạn');
    }
  }

  async getProfile(userId: string) {
    const user = await this.userModel.findById(userId).exec();
    if (!user) return null;
    const obj = typeof user.toObject === 'function' ? user.toObject() : (user as unknown as Record<string, unknown>);
    const hasPassword = Boolean(obj.password);
    delete obj.password;
    return { ...obj, has_password: hasPassword };
  }
}
