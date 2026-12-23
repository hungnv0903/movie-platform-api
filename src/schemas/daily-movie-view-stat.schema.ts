import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

@Schema({ timestamps: true, collection: 'daily_movie_view_stats' })
export class DailyMovieViewStat extends Document {
  @Prop({ required: true })
  date: string; // YYYY-MM-DD (Asia/Ho_Chi_Minh)

  @Prop({ type: Types.ObjectId, ref: 'Movie', required: true })
  movie_id: Types.ObjectId;

  @Prop({ default: 0 })
  views: number;
}

export const DailyMovieViewStatSchema = SchemaFactory.createForClass(DailyMovieViewStat);
DailyMovieViewStatSchema.index({ date: 1, movie_id: 1 }, { unique: true });
DailyMovieViewStatSchema.index({ date: 1, views: -1 });
