import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CrawlerService } from './crawler.service.js';
import { CrawlerController } from './crawler.controller.js';
import { Movie, MovieSchema } from '../schemas/movie.schema.js';
import { Category, CategorySchema } from '../schemas/category.schema.js';
import { Country, CountrySchema } from '../schemas/country.schema.js';
import { AuthModule } from '../auth/auth.module.js';
import { CrawlerHistoryModule } from '../crawler-history/crawler-history.module.js';

import { Actor, ActorSchema } from '../schemas/actor.schema.js';
import { TmdbModule } from '../tmdb/tmdb.module.js';

@Module({
  imports: [
    AuthModule,
    CrawlerHistoryModule,
    TmdbModule,
    MongooseModule.forFeature([
      { name: Movie.name, schema: MovieSchema },
      { name: Actor.name, schema: ActorSchema },
      { name: Category.name, schema: CategorySchema },
      { name: Country.name, schema: CountrySchema },
    ]),
  ],
  controllers: [CrawlerController],
  providers: [CrawlerService],
  exports: [CrawlerService],
})
export class CrawlerModule {}
