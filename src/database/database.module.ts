import { Module, Injectable, Logger } from '@nestjs/common';
import { CrawlerModule } from '../crawler/crawler.module.js';
import { CrawlerService } from '../crawler/crawler.service.js';

@Injectable()
export class DatabaseSeeder {
  private readonly logger = new Logger(DatabaseSeeder.name);

  constructor(
    private crawlerService: CrawlerService,
  ) {}

  onApplicationBootstrap(): void {
    if (process.env.SKIP_STARTUP_SEED === 'true') {
      this.logger.log('SKIP_STARTUP_SEED=true, bỏ qua đồng bộ dữ liệu ban đầu.');
      return;
    }
    void this.crawlerService.checkAndSeedOnStartup().catch((err) => {
      this.logger.error('Lỗi đồng bộ dữ liệu ban đầu khi khởi động:', err);
    });
  }
}

@Module({
  imports: [CrawlerModule],
  providers: [DatabaseSeeder],
})
export class DatabaseModule {}
