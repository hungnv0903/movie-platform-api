import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ timestamps: true })
export class TypeAvatar extends Document {
  @Prop({ required: true })
  name: string;

  @Prop()
  description: string;

  @Prop({ default: true })
  is_public: boolean;
}

export const TypeAvatarSchema = SchemaFactory.createForClass(TypeAvatar);
