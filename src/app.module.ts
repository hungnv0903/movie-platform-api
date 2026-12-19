import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ScheduleModule } from '@nestjs/schedule';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CacheModule } from '@nestjs/cache-manager';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { MoviesModule } from './movies/movies.module.js';
import { CategoriesModule } from './categories/categories.module.js';
import { CountriesModule } from './countries/countries.module.js';
import { CrawlerModule } from './crawler/crawler.module.js';
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';
import { CommentsModule } from './comments/comments.module.js';
import { ActorsModule } from './actors/actors.module.js';
import { WatchHistoryModule } from './watch-history/watch-history.module.js';
import { RatingsModule } from './ratings/ratings.module.js';
import { PlaylistsModule } from './playlists/playlists.module.js';
import { FilmReportsModule } from './film-reports/film-reports.module.js';
import { AvatarsModule } from './avatars/avatars.module.js';
import { PermissionsModule } from './permissions/permissions.module.js';
import { CrawlerHistoryModule } from './crawler-history/crawler-history.module.js';
import { DatabaseModule } from './database/database.module.js';
import { CacheModule as CacheAdminController } from './cache/cache.module.js';
import { TmdbModule } from './tmdb/tmdb.module.js';
import { SlidersModule } from './sliders/sliders.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        uri: configService.getOrThrow<string>('MONGODB_URI'),
      }),
    }),
    ScheduleModule.forRoot(),
    CacheModule.registerAsync({
      isGlobal: true,
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        store: 'cache-manager-redis-store',
        host: configService.get<string>('REDIS_HOST') || 'localhost',
        port: Number(configService.get<string>('REDIS_PORT') || 6379),
        password: configService.get<string>('REDIS_PASSWORD') || undefined,
        ttl: 300,
      }),
    }),
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        throttlers: [
          {
            ttl: Number(configService.get<string>('THROTTLE_TTL') || 60000),
            limit: Number(configService.get<string>('THROTTLE_LIMIT') || 100),
          },
        ],
      }),
    }),
    AuthModule,
    PermissionsModule,
    CrawlerHistoryModule,
    DatabaseModule,
    MoviesModule,
    CategoriesModule,
    CountriesModule,
    CrawlerModule,
    UsersModule,
    CommentsModule,
    ActorsModule,
    WatchHistoryModule,
    RatingsModule,
    PlaylistsModule,
    FilmReportsModule,
    AvatarsModule,
    CacheAdminController,
    TmdbModule,
    SlidersModule,
    NotificationsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
