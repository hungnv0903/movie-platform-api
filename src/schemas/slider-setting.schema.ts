import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';

export type SliderMode = 'latest' | 'manual';

@Schema({ timestamps: true, collection: 'slider_settings' })
export class SliderSetting extends Document {
  @Prop({ required: true, unique: true, default: 'home' })
  key: string;

  @Prop({ type: String, enum: ['latest', 'manual'], default: 'latest' })
  mode: SliderMode;

  @Prop({ type: Number, min: 1, max: 12, default: 6 })
  limit: number;

  @Prop({ type: [{ type: MongooseSchema.Types.ObjectId, ref: 'Movie' }], default: [] })
  movie_ids: MongooseSchema.Types.ObjectId[];

  @Prop({ type: Number, default: 48 })
  refresh_interval_hours: number;

  @Prop({ type: Date, default: null })
  last_refreshed_at: Date | null;

  @Prop({ type: [{ type: MongooseSchema.Types.ObjectId, ref: 'Movie' }], default: [] })
  snapshot_movie_ids: MongooseSchema.Types.ObjectId[];
}

export const SliderSettingSchema = SchemaFactory.createForClass(SliderSetting);
