import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { FilmReportsController } from './film-reports.controller.js';
import { FilmReportsService } from './film-reports.service.js';
import { FilmReport, FilmReportSchema } from '../schemas/film-report.schema.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: FilmReport.name, schema: FilmReportSchema }]),
    AuthModule,
  ],
  controllers: [FilmReportsController],
  providers: [FilmReportsService],
  exports: [FilmReportsService],
})
export class FilmReportsModule {}