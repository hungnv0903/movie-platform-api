import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';

@Schema({ timestamps: true })
export class FilmReport extends Document {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User' })
  user_id: MongooseSchema.Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Movie', required: true })
  movie_id: MongooseSchema.Types.ObjectId;

  @Prop()
  movie_slug: string;

  @Prop()
  episode_slug: string;

  @Prop({ required: true })
  issue_type: string;

  @Prop()
  description: string;

  @Prop({ enum: ['pending', 'resolved', 'ignored'], default: 'pending' })
  status: string;
}

export const FilmReportSchema = SchemaFactory.createForClass(FilmReport);
FilmReportSchema.index({ movie_id: 1 });
FilmReportSchema.index({ status: 1 });
