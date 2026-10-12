import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CrawlerHistory, CrawlerHistorySchema } from '../schemas/crawler-history.schema.js';
import { Movie, MovieSchema } from '../schemas/movie.schema.js';
import { AuthModule } from '../auth/auth.module.js';
import { CrawlerHistoryController } from './crawler-history.controller.js';
import { CrawlerHistoryService } from './crawler-history.service.js';

@Module({
  imports: [
    AuthModule,
    MongooseModule.forFeature([
      { name: CrawlerHistory.name, schema: CrawlerHistorySchema },
      { name: Movie.name, schema: MovieSchema },
    ]),
  ],
  controllers: [CrawlerHistoryController],
  providers: [CrawlerHistoryService],
  exports: [CrawlerHistoryService],
})
export class CrawlerHistoryModule {}
