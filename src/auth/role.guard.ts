import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { PERMISSIONS_KEY } from './permissions.decorator.js';

@Injectable()
export class RoleGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user as { role?: string } | undefined;

    if (!user) {
      return false;
    }

    if (user.role === 'admin') {
      return true;
    }

    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return false;
    }

    if (!user.role) {
      return false;
    }

    const roleModel = this.connection.models['Role'];
    if (!roleModel) {
      return false;
    }

    const roleDoc = (await roleModel
      .findOne({ name: user.role })
      .lean()
      .exec()) as { permissions?: string[]; is_active?: boolean } | null;

    if (!roleDoc || roleDoc.is_active === false) {
      return false;
    }

    const grantedPermissions = new Set(roleDoc.permissions ?? []);
    if (grantedPermissions.has('*')) {
      return true;
    }

    return requiredPermissions.every((perm) => grantedPermissions.has(perm));
  }
}
