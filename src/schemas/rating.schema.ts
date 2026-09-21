import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';

@Schema({ timestamps: true })
export class Rating extends Document {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  user_id: MongooseSchema.Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Movie', required: true })
  movie_id: MongooseSchema.Types.ObjectId;

  @Prop({ required: true, min: 1, max: 10 })
  score: number;

  @Prop()
  content: string;

  @Prop({ default: 0 })
  up_votes: number;

  @Prop({ default: 0 })
  down_votes: number;
}

export const RatingSchema = SchemaFactory.createForClass(Rating);
RatingSchema.index({ user_id: 1, movie_id: 1 }, { unique: true });
