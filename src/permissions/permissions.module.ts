import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Role, RoleSchema } from '../schemas/role.schema.js';
import { RolePermission, RolePermissionSchema } from '../schemas/role-permission.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Role.name, schema: RoleSchema },
      { name: RolePermission.name, schema: RolePermissionSchema },
    ]),
  ],
  exports: [MongooseModule],
})
export class PermissionsModule {}
