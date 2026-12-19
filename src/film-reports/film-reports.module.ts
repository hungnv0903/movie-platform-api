import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { FilmReportsController } from './film-reports.controller.js';
import { FilmReportsService } from './film-reports.service.js';
import { FilmReport, FilmReportSchema } from '../schemas/film-report.schema.js';
import { Movie, MovieSchema } from '../schemas/movie.schema.js';
import { AuthModule } from '../auth/auth.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: FilmReport.name, schema: FilmReportSchema },
      { name: Movie.name, schema: MovieSchema },
    ]),
    AuthModule,
    NotificationsModule,
  ],
  controllers: [FilmReportsController],
  providers: [FilmReportsService],
  exports: [FilmReportsService],
})
export class FilmReportsModule {}