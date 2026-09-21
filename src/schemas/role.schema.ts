import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ timestamps: true })
export class Role extends Document {
  @Prop({ required: true, unique: true })
  name: string; // 'user', 'admin'

  @Prop({ default: true })
  is_active: boolean;

  @Prop({ type: [String], default: [] })
  permissions: string[]; // danh sách quyền dạng 'resource:action'
}
export const RoleSchema = SchemaFactory.createForClass(Role);
