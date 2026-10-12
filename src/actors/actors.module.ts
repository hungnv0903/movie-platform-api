import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ActorsController } from './actors.controller.js';
import { ActorsService } from './actors.service.js';
import { Actor, ActorSchema } from '../schemas/actor.schema.js';
import { Movie, MovieSchema } from '../schemas/movie.schema.js';

import { TmdbModule } from '../tmdb/tmdb.module.js';

@Module({
  imports: [
    TmdbModule,
    MongooseModule.forFeature([
      { name: Actor.name, schema: ActorSchema },
      { name: Movie.name, schema: MovieSchema },
    ]),
  ],
  controllers: [ActorsController],
  providers: [ActorsService],
  exports: [ActorsService],
})
export class ActorsModule {}