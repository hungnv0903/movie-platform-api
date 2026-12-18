import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ timestamps: true })
export class Actor extends Document {
  @Prop({ required: true, index: true })
  name: string;

  @Prop()
  slug: string;

  @Prop()
  avatar: string;

  @Prop()
  bio: string;

  @Prop()
  birth_date: Date;

  @Prop()
  nationality: string;

  @Prop({ default: true })
  is_public: boolean;

  @Prop()
  tmdb_checked_at?: Date;
}

export const ActorSchema = SchemaFactory.createForClass(Actor);
ActorSchema.index({ slug: 1 }, { sparse: true });
