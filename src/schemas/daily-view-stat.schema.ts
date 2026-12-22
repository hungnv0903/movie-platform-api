import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ timestamps: true, collection: 'daily_view_stats' })
export class DailyViewStat extends Document {
  @Prop({ required: true, unique: true })
  date: string; // YYYY-MM-DD (Asia/Ho_Chi_Minh)

  @Prop({ default: 0 })
  views: number;
}

export const DailyViewStatSchema = SchemaFactory.createForClass(DailyViewStat);
