import { Module, Injectable } from '@nestjs/common';
import { CrawlerModule } from '../crawler/crawler.module.js';
import { CrawlerService } from '../crawler/crawler.service.js';

@Injectable()
export class DatabaseSeeder {
  constructor(
    private crawlerService: CrawlerService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.crawlerService.checkAndSeedOnStartup();
  }
}

@Module({
  imports: [CrawlerModule],
  providers: [DatabaseSeeder],
})
export class DatabaseModule {}
