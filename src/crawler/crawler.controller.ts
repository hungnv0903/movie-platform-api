import {
  BadRequestException, Controller, Param, Post, Query, UseGuards,
} from '@nestjs/common';
import {
  ApiTags, ApiOperation, ApiParam, ApiQuery, ApiBearerAuth,
} from '@nestjs/swagger';
import { CrawlerService, SyncTaxonomyResult } from './crawler.service.js';
import { CrawlerHistoryService } from '../crawler-history/crawler-history.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RoleGuard } from '../auth/role.guard.js';
import { Permissions } from '../auth/permissions.decorator.js';

@ApiTags('crawler')
@Controller('crawler')
export class CrawlerController {
  constructor(
    private readonly crawlerService: CrawlerService,
    private readonly crawlerHistoryService: CrawlerHistoryService,
  ) {}

  @Post('recent')
  @ApiOperation({ summary: 'Kích hoạt crawler đồng bộ danh sách phim mới cập nhật (Admin)' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Trang phim mới cần đồng bộ' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('crawler:trigger')
  async syncRecentMovies(@Query('page') page?: string) {
    const pageNum = Number(page) || 1;
    const start = Date.now();
    const result = await this.crawlerService.syncRecentMovies(pageNum, true);
    const duration = Date.now() - start;

    await this.crawlerHistoryService.create({
      task_type: 'recent_movies',
      synced: result.synced,
      failed: result.failed,
      total: result.total,
      page: result.page,
      duration_ms: duration,
      message: result.message,
      is_success: result.is_success ?? result.failed === 0,
    });

    return result;
  }

  @Post('cinema')
  @ApiOperation({ summary: 'Kích hoạt crawler đồng bộ danh sách phim chiếu rạp (Admin)' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Trang phim chiếu rạp' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Số lượng mỗi trang (1-48)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('crawler:trigger')
  async syncCinemaMovies(@Query('page') page?: string, @Query('limit') limit?: string) {
    const pageNum = Number(page) || 1;
    const limitNum = Number(limit) || 24;
    const start = Date.now();
    const result = await this.crawlerService.syncCinemaMovies(pageNum, limitNum, true);
    const duration = Date.now() - start;

    await this.crawlerHistoryService.create({
      task_type: 'cinema_movies',
      synced: result.synced,
      failed: result.failed,
      total: result.total,
      page: result.page,
      duration_ms: duration,
      message: result.message,
      is_success: result.is_success ?? result.failed === 0,
    });

    return result;
  }

  @Post('category/:slug')
  @ApiOperation({ summary: 'Kích hoạt crawler đồng bộ phim theo thể loại (Admin)' })
  @ApiParam({ name: 'slug', required: true, description: 'Slug thể loại (VD: hanh-dong, tinh-cam, phim-18, chieu-rap)' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Trang cần đồng bộ' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Số lượng mỗi trang (1-48)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('crawler:trigger')
  async syncCategoryMovies(
    @Param('slug') slug: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const safeSlug = String(slug || '').trim().toLowerCase();
    if (!/^[a-z0-9-]+$/.test(safeSlug)) {
      throw new BadRequestException('Slug thể loại không hợp lệ');
    }
    const pageNum = Number(page) || 1;
    const limitNum = Number(limit) || 24;
    const start = Date.now();
    const result = await this.crawlerService.syncMoviesByCategory(safeSlug, pageNum, limitNum, true);
    const duration = Date.now() - start;

    await this.crawlerHistoryService.create({
      task_type: 'category_movies',
      slug: safeSlug,
      synced: result.synced,
      failed: result.failed,
      total: result.total,
      page: result.page,
      duration_ms: duration,
      message: result.message,
      is_success: result.is_success ?? result.failed === 0,
    });

    return result;
  }

  @Post('country/:slug')
  @ApiOperation({ summary: 'Kích hoạt crawler đồng bộ phim theo quốc gia (Admin)' })
  @ApiParam({ name: 'slug', required: true, description: 'Slug quốc gia (VD: han-quoc, trung-quoc, au-my, viet-nam)' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Trang cần đồng bộ' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Số lượng mỗi trang (1-48)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('crawler:trigger')
  async syncCountryMovies(
    @Param('slug') slug: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const safeSlug = String(slug || '').trim().toLowerCase();
    if (!/^[a-z0-9-]+$/.test(safeSlug)) {
      throw new BadRequestException('Slug quốc gia không hợp lệ');
    }
    const pageNum = Number(page) || 1;
    const limitNum = Number(limit) || 24;
    const start = Date.now();
    const result = await this.crawlerService.syncMoviesByCountry(safeSlug, pageNum, limitNum, true);
    const duration = Date.now() - start;

    await this.crawlerHistoryService.create({
      task_type: 'country_movies',
      slug: safeSlug,
      synced: result.synced,
      failed: result.failed,
      total: result.total,
      page: result.page,
      duration_ms: duration,
      message: result.message,
      is_success: result.is_success ?? result.failed === 0,
    });

    return result;
  }

  @Post('movies/:slug')
  @ApiOperation({ summary: 'Kích hoạt crawler đồng bộ chi tiết 1 phim theo slug (Admin)' })
  @ApiParam({ name: 'slug', required: true, description: 'Slug của phim cần đồng bộ' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('crawler:trigger')
  async syncMovieDetail(@Param('slug') slug: string) {
    const start = Date.now();
    const result = await this.crawlerService.syncMovieDetail(slug, true);
    const duration = Date.now() - start;

    await this.crawlerHistoryService.create({
      task_type: 'movie_detail',
      slug,
      synced: result.synced ? 1 : 0,
      failed: result.synced ? 0 : 1,
      total: 1,
      duration_ms: duration,
      message: result.message || (result.synced ? 'Đồng bộ phim thành công' : 'Đồng bộ phim thất bại'),
      is_success: result.synced,
    });

    return result;
  }

  @Post('taxonomies')
  @ApiOperation({ summary: 'Kích hoạt crawler đồng bộ thể loại và quốc gia (Admin)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('crawler:trigger')
  async syncTaxonomies(): Promise<SyncTaxonomyResult> {
    const start = Date.now();
    const result = await this.crawlerService.syncTaxonomies();
    const duration = Date.now() - start;

    await this.crawlerHistoryService.create({
      task_type: 'taxonomies',
      synced: result.categories.synced + result.countries.synced,
      failed: result.categories.failed + result.countries.failed,
      duration_ms: duration,
      message: result.message,
      is_success:
        result.is_success ?? (result.categories.failed === 0 && result.countries.failed === 0),
    });

    return result;
  }
}
