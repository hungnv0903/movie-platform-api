import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { WatchHistoryController } from './watch-history.controller.js';
import { WatchHistoryService } from './watch-history.service.js';
import { WatchHistory, WatchHistorySchema } from '../schemas/watch-history.schema.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: WatchHistory.name, schema: WatchHistorySchema }]),
    AuthModule,
  ],
  controllers: [WatchHistoryController],
  providers: [WatchHistoryService],
  exports: [WatchHistoryService],
})
export class WatchHistoryModule {}