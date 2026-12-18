import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RoleGuard } from './role.guard.js';

function createMockContext(user?: { role?: string }): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
    getHandler: () => (() => undefined),
    getClass: () => class TestController {},
  } as unknown as ExecutionContext;
}

describe('RoleGuard', () => {
  let reflector: { getAllAndOverride: ReturnType<typeof vi.fn> };
  let roleModel: { findOne: ReturnType<typeof vi.fn> };
  let connection: { models: Record<string, any> };
  let guard: RoleGuard;

  beforeEach(() => {
    reflector = {
      getAllAndOverride: vi.fn(),
    };
    roleModel = {
      findOne: vi.fn(),
    };
    connection = {
      models: {
        Role: roleModel,
      },
    };
    guard = new RoleGuard(reflector as unknown as Reflector, connection as any);
  });

  it('denies access when no user is attached to the request', async () => {
    const allowed = await guard.canActivate(createMockContext(undefined));
    expect(allowed).toBe(false);
    expect(roleModel.findOne).not.toHaveBeenCalled();
  });

  it('allows admin role to bypass all permission checks', async () => {
    reflector.getAllAndOverride.mockReturnValue(['movie:delete', 'cache:flush']);
    const allowed = await guard.canActivate(createMockContext({ role: 'admin' }));
    expect(allowed).toBe(true);
    expect(roleModel.findOne).not.toHaveBeenCalled();
  });

  it('strictly denies non-admin role when no @Permissions metadata is specified', async () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    const allowed = await guard.canActivate(createMockContext({ role: 'editor' }));
    expect(allowed).toBe(false);
    expect(roleModel.findOne).not.toHaveBeenCalled();
  });

  it('allows custom role when it has all required permissions', async () => {
    reflector.getAllAndOverride.mockReturnValue(['movie:create', 'movie:update']);
    roleModel.findOne.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue({
          name: 'editor',
          is_active: true,
          permissions: ['movie:read', 'movie:create', 'movie:update'],
        }),
      }),
    });

    const allowed = await guard.canActivate(createMockContext({ role: 'editor' }));
    expect(allowed).toBe(true);
    expect(roleModel.findOne).toHaveBeenCalledWith({ name: 'editor' });
  });

  it('allows custom role when it has wildcard permission (*)', async () => {
    reflector.getAllAndOverride.mockReturnValue(['movie:delete']);
    roleModel.findOne.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue({
          name: 'super_editor',
          is_active: true,
          permissions: ['*'],
        }),
      }),
    });

    const allowed = await guard.canActivate(createMockContext({ role: 'super_editor' }));
    expect(allowed).toBe(true);
  });

  it('denies custom role when missing any required permission', async () => {
    reflector.getAllAndOverride.mockReturnValue(['movie:create', 'movie:delete']);
    roleModel.findOne.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue({
          name: 'editor',
          is_active: true,
          permissions: ['movie:create'],
        }),
      }),
    });

    const allowed = await guard.canActivate(createMockContext({ role: 'editor' }));
    expect(allowed).toBe(false);
  });

  it('denies custom role when role is inactive', async () => {
    reflector.getAllAndOverride.mockReturnValue(['movie:create']);
    roleModel.findOne.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue({
          name: 'editor',
          is_active: false,
          permissions: ['movie:create'],
        }),
      }),
    });

    const allowed = await guard.canActivate(createMockContext({ role: 'editor' }));
    expect(allowed).toBe(false);
  });
});
