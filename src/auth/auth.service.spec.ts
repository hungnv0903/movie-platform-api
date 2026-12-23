import { describe, it, expect, vi, beforeEach } from 'vitest';
import { UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  const userId = '507f1f77bcf86cd799439011';
  let userModel: any;
  let jwtService: any;
  let refreshTokenService: any;
  let service: AuthService;

  beforeEach(() => {
    userModel = {
      findOne: vi.fn(),
      findById: vi.fn(),
      create: vi.fn(),
    };
    jwtService = {
      sign: vi.fn().mockReturnValue('new-access-token'),
    };
    refreshTokenService = {
      sign: vi.fn().mockReturnValue('new-refresh-token'),
      verify: vi.fn(),
    };
    service = new AuthService(userModel, jwtService, refreshTokenService);
  });

  describe('refresh', () => {
    it('strips iat/exp and signs with fresh role and email from DB', async () => {
      refreshTokenService.verify.mockReturnValue({
        sub: userId,
        email: 'old@example.com',
        role: 'user',
        iat: 1700000000,
        exp: 1700604800,
      });
      userModel.findById.mockReturnValue({
        select: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue({
            _id: { toString: () => userId },
            username: 'admin-fresh',
            email: 'fresh@example.com',
            role: 'admin',
            is_active: true,
          }),
        }),
      });

      const result = await service.refresh({ refresh_token: 'valid-rt' });

      expect(result.access_token).toBe('new-access-token');
      expect(result.refresh_token).toBe('new-refresh-token');
      expect(result.user).toEqual({
        id: expect.anything(),
        username: 'admin-fresh',
        email: 'fresh@example.com',
        role: 'admin',
      });
      expect(jwtService.sign).toHaveBeenCalledWith({
        sub: userId,
        email: 'fresh@example.com',
        role: 'admin',
      });
      expect(refreshTokenService.sign).toHaveBeenCalledWith({
        sub: userId,
        email: 'fresh@example.com',
        role: 'admin',
      });
    });

    it('rejects inactive user during refresh', async () => {
      refreshTokenService.verify.mockReturnValue({
        sub: userId,
        email: 'user@example.com',
        role: 'user',
      });
      userModel.findById.mockReturnValue({
        select: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue({
            _id: { toString: () => userId },
            email: 'user@example.com',
            role: 'user',
            is_active: false,
          }),
        }),
      });

      await expect(service.refresh({ refresh_token: 'valid-rt' })).rejects.toThrow(
        UnauthorizedException,
      );
      expect(jwtService.sign).not.toHaveBeenCalled();
    });

    it('rejects missing refresh token', async () => {
      await expect(service.refresh({ refresh_token: '' })).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('login', () => {
    it('blocks inactive user from logging in', async () => {
      const hashedPassword = await bcrypt.hash('secret123', 4);
      userModel.findOne.mockResolvedValue({
        _id: { toString: () => userId },
        username: 'inactive',
        email: 'inactive@example.com',
        password: hashedPassword,
        role: 'user',
        is_active: false,
      });

      await expect(
        service.login({ email: 'inactive@example.com', password: 'secret123' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('logs in an active user with valid password', async () => {
      const hashedPassword = await bcrypt.hash('secret123', 4);
      userModel.findOne.mockResolvedValue({
        _id: { toString: () => userId },
        username: 'alice',
        email: 'alice@example.com',
        password: hashedPassword,
        role: 'user',
        is_active: true,
      });

      const res = await service.login({ email: 'alice@example.com', password: 'secret123' });
      expect(res.access_token).toBe('new-access-token');
      expect(res.user.email).toBe('alice@example.com');
    });
  });
});
