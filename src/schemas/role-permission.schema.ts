import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ timestamps: true })
export class RolePermission extends Document {
  @Prop({ required: true })
  role: string;

  @Prop({ required: true })
  resource: string;

  @Prop({ required: true, enum: ['read', 'create', 'update', 'delete', 'manage'] })
  action: string;

  @Prop({ default: true })
  is_active: boolean;
}
export const RolePermissionSchema = SchemaFactory.createForClass(RolePermission);
