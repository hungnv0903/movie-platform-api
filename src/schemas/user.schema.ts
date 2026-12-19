import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';

export type OAuthProviderName = 'google' | 'facebook' | 'github';

@Schema({ _id: false })
export class AuthProvider {
  @Prop({ type: String, enum: ['google', 'facebook', 'github'], required: true })
  provider: OAuthProviderName;

  @Prop({ required: true })
  provider_id: string;

  @Prop()
  email?: string;

  @Prop({ default: Date.now })
  linked_at: Date;
}

export const AuthProviderSchema = SchemaFactory.createForClass(AuthProvider);

@Schema({ timestamps: true })
export class User extends Document {
  @Prop({ required: true, unique: true })
  username: string;

  @Prop({ required: true, unique: true })
  email: string;

  @Prop({ required: false })
  password?: string;

  @Prop()
  name: string;

  @Prop({ enum: ['male', 'female', 'other'] })
  gender: string;

  @Prop()
  avatar: string;

  @Prop({ default: false })
  email_verified: boolean;

  @Prop({ type: [AuthProviderSchema], default: [] })
  auth_providers: AuthProvider[];

  @Prop([{ type: MongooseSchema.Types.ObjectId, ref: 'Movie' }])
  favorite_movies: MongooseSchema.Types.ObjectId[];

  @Prop([{ type: MongooseSchema.Types.ObjectId, ref: 'Actor' }])
  favorite_actors: MongooseSchema.Types.ObjectId[];

  @Prop({ default: true })
  is_active: boolean;

  @Prop({ default: 'user', trim: true })
  role: string;
}

export const UserSchema = SchemaFactory.createForClass(User);
UserSchema.index(
  { 'auth_providers.provider': 1, 'auth_providers.provider_id': 1 },
  {
    unique: true,
    partialFilterExpression: {
      'auth_providers.provider_id': { $exists: true, $type: 'string' },
    },
  },
);
