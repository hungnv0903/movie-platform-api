import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';

@Schema({ timestamps: true })
export class WatchHistory extends Document {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  user_id: MongooseSchema.Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Movie', required: true })
  movie_id: MongooseSchema.Types.ObjectId;

  @Prop()
  movie_slug: string;

  @Prop()
  episode_slug: string;

  @Prop()
  server_name: string;

  @Prop({ default: 0 })
  progress_seconds: number;

  @Prop({ default: 0, min: 0, max: 100 })
  progress_percent: number;

  @Prop({ default: Date.now })
  watched_at: Date;
}

export const WatchHistorySchema = SchemaFactory.createForClass(WatchHistory);
WatchHistorySchema.index({ user_id: 1, movie_id: 1, episode_slug: 1 }, { unique: true });
WatchHistorySchema.index({ user_id: 1, watched_at: -1 });
