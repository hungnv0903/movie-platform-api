import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ timestamps: true })
export class CrawlerHistory extends Document {
  @Prop({ required: true })
  task_type: string; // 'recent_movies' | 'taxonomies' | 'movie_detail'

  @Prop()
  slug?: string;

  @Prop({ default: 0 })
  synced: number;

  @Prop({ default: 0 })
  failed: number;

  @Prop({ default: 0 })
  total: number;

  @Prop()
  page?: number;

  @Prop()
  duration_ms?: number;

  @Prop()
  message?: string;

  @Prop({ default: true })
  is_success: boolean;
}

export const CrawlerHistorySchema = SchemaFactory.createForClass(CrawlerHistory);
CrawlerHistorySchema.index({ createdAt: -1 });
