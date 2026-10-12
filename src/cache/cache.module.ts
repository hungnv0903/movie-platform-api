import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { CacheController } from './cache.controller.js';
import { CacheService } from './cache.service.js';

@Module({
  imports: [AuthModule],
  controllers: [CacheController],
  providers: [CacheService],
  exports: [CacheService],
})
export class CacheModule {}