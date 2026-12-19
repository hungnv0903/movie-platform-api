import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';

@Schema({ _id: false })
export class EpisodeData {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true })
  slug: string;

  @Prop()
  filename: string;

  @Prop({ required: true })
  link_embed: string;

  @Prop({ required: true })
  link_m3u8: string;
}

@Schema({ _id: false })
export class ServerEpisode {
  @Prop({ required: true })
  server_name: string;

  @Prop({ type: [SchemaFactory.createForClass(EpisodeData)] })
  server_data: EpisodeData[];
}

@Schema({ timestamps: true })
export class Movie extends Document {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true, unique: true })
  slug: string;

  @Prop()
  origin_name: string;

  @Prop()
  content: string;

  @Prop()
  description: string;

  @Prop()
  type: string;

  @Prop()
  status: string;

  @Prop()
  thumb_url: string;

  @Prop()
  poster_url: string;

  @Prop()
  backdrop_url?: string;

  @Prop()
  tmdb_backdrop_checked_at?: Date;

  @Prop([String])
  galleries: string[];

  @Prop({ default: true })
  is_public: boolean;

  @Prop({ default: false })
  is_copyright: boolean;

  @Prop({ default: false })
  sub_docquyen: boolean;

  @Prop({ default: false })
  chieurap: boolean;

  @Prop()
  trailer_url: string;

  @Prop()
  time: string;

  @Prop()
  episode_current: string;

  @Prop()
  episode_total: string;

  @Prop()
  quality: string;

  @Prop()
  lang: string;

  @Prop()
  notify: string;

  @Prop()
  showtimes: string;

  @Prop()
  year: number;

  @Prop({ default: 0 })
  view: number;

  @Prop([String])
  actor: string[];

  @Prop([{ type: MongooseSchema.Types.ObjectId, ref: 'Actor' }])
  actor_refs: MongooseSchema.Types.ObjectId[];

  @Prop([String])
  director: string[];

  @Prop([{ type: MongooseSchema.Types.ObjectId, ref: 'Category' }])
  category: MongooseSchema.Types.ObjectId[];

  @Prop([{ type: MongooseSchema.Types.ObjectId, ref: 'Country' }])
  country: MongooseSchema.Types.ObjectId[];

  @Prop({ type: [SchemaFactory.createForClass(ServerEpisode)] })
  episodes: ServerEpisode[];
}
export const MovieSchema = SchemaFactory.createForClass(Movie);
MovieSchema.index({ year: -1, createdAt: -1 });
MovieSchema.index({ category: 1 });
MovieSchema.index({ country: 1 });
MovieSchema.index({ type: 1 });
MovieSchema.index({ status: 1 });
MovieSchema.index({ is_public: 1 });
MovieSchema.index({ chieurap: 1 });
MovieSchema.index({ view: -1 });
MovieSchema.index({ actor_refs: 1 });
