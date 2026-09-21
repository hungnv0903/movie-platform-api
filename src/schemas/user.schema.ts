import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';

@Schema({ timestamps: true })
export class User extends Document {
  @Prop({ required: true, unique: true })
  username: string;

  @Prop({ required: true, unique: true })
  email: string;

  @Prop({ required: true })
  password: string;

  @Prop()
  name: string;

  @Prop({ enum: ['male', 'female', 'other'] })
  gender: string;

  @Prop()
  avatar: string;

  @Prop([{ type: MongooseSchema.Types.ObjectId, ref: 'Movie' }])
  favorite_movies: MongooseSchema.Types.ObjectId[];

  @Prop([{ type: MongooseSchema.Types.ObjectId, ref: 'Actor' }])
  favorite_actors: MongooseSchema.Types.ObjectId[];

  @Prop({ default: true })
  is_active: boolean;

  @Prop({ enum: ['user', 'admin'], default: 'user' })
  role: string;
}
export const UserSchema = SchemaFactory.createForClass(User);
