import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MoviesController } from './movies.controller.js';
import { MoviesService } from './movies.service.js';
import { Movie, MovieSchema } from '../schemas/movie.schema.js';
import { Category, CategorySchema } from '../schemas/category.schema.js';
import { Country, CountrySchema } from '../schemas/country.schema.js';
import { DailyViewStat, DailyViewStatSchema } from '../schemas/daily-view-stat.schema.js';
import { DailyMovieViewStat, DailyMovieViewStatSchema } from '../schemas/daily-movie-view-stat.schema.js';
import { TmdbModule } from '../tmdb/tmdb.module.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Movie.name, schema: MovieSchema },
      { name: Category.name, schema: CategorySchema },
      { name: Country.name, schema: CountrySchema },
      { name: DailyViewStat.name, schema: DailyViewStatSchema },
      { name: DailyMovieViewStat.name, schema: DailyMovieViewStatSchema },
    ]),
    TmdbModule,
  ],
  controllers: [MoviesController],
  providers: [MoviesService],
})
export class MoviesModule {}
