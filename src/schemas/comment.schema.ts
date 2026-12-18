import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';

@Schema({ timestamps: true })
export class Comment extends Document {
  @Prop({ required: true, index: true })
  movie_slug: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Movie' })
  movie_id: MongooseSchema.Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  user_id: MongooseSchema.Types.ObjectId;

  @Prop({ required: true })
  content: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Comment', default: null })
  parent_comment_id: MongooseSchema.Types.ObjectId | null;

  @Prop({ min: 1, max: 10 })
  rating: number;

  @Prop({ default: 0 })
  up_votes: number;

  @Prop({ default: 0 })
  down_votes: number;

  @Prop({ default: true })
  is_approved: boolean;
}

export const CommentSchema = SchemaFactory.createForClass(Comment);
CommentSchema.index({ movie_id: 1 });
CommentSchema.index({ user_id: 1 });
CommentSchema.index({ parent_comment_id: 1 });
CommentSchema.index({ is_approved: 1 });
