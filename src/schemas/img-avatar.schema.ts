import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';

@Schema({ timestamps: true })
export class ImgAvatar extends Document {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'TypeAvatar', required: true })
  type_avatar_id: MongooseSchema.Types.ObjectId;

  @Prop({ required: true })
  url: string;

  @Prop({ default: true })
  is_public: boolean;
}

export const ImgAvatarSchema = SchemaFactory.createForClass(ImgAvatar);
ImgAvatarSchema.index({ type_avatar_id: 1 });
