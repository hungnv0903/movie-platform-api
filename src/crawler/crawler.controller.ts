import {
  Controller, Param, Post, Query, UseGuards,
} from '@nestjs/common';
import {
  ApiTags, ApiOperation, ApiParam, ApiQuery, ApiBearerAuth,
} from '@nestjs/swagger';
import { CrawlerService, SyncTaxonomyResult } from './crawler.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RoleGuard } from '../auth/role.guard.js';

@ApiTags('crawler')
@Controller('crawler')
export class CrawlerController {
  constructor(private readonly crawlerService: CrawlerService) {}

  @Post('recent')
  @ApiOperation({ summary: 'Kích hoạt crawler đồng bộ danh sách phim mới cập nhật (Admin)' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Trang phim mới cần đồng bộ' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  syncRecentMovies(@Query('page') page?: string) {
    return this.crawlerService.syncRecentMovies(Number(page) || 1);
  }

  @Post('movies/:slug')
  @ApiOperation({ summary: 'Kích hoạt crawler đồng bộ chi tiết 1 phim theo slug (Admin)' })
  @ApiParam({ name: 'slug', required: true, description: 'Slug của phim cần đồng bộ' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  syncMovieDetail(@Param('slug') slug: string) {
    return this.crawlerService.syncMovieDetail(slug);
  }

  @Post('taxonomies')
  @ApiOperation({ summary: 'Kích hoạt crawler đồng bộ thể loại và quốc gia (Admin)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  syncTaxonomies(): Promise<SyncTaxonomyResult> {
    return this.crawlerService.syncTaxonomies();
  }
}
