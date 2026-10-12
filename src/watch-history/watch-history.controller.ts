import { Controller, Post, Get, Delete, Param, Query, Body, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiParam, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { WatchHistoryService } from './watch-history.service.js';
import { UpdateWatchHistoryDto } from './dto/update-watch-history.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';

@ApiTags('watch-history')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('watch-history')
export class WatchHistoryController {
  constructor(private readonly watchHistoryService: WatchHistoryService) {}

  @Post('update')
  @ApiOperation({ summary: 'Cập nhật tiến trình xem phim' })
  @ApiBody({ type: UpdateWatchHistoryDto })
  updateProgress(@Req() req: any, @Body() dto: UpdateWatchHistoryDto) {
    return this.watchHistoryService.updateProgress(req.user.userId, dto);
  }

  @Get('film/:movieId')
  @ApiOperation({ summary: 'Lấy tiến trình xem của tất cả tập trong một bộ phim' })
  @ApiParam({ name: 'movieId', required: true, description: 'ID của phim' })
  getFilmProgress(@Req() req: any, @Param('movieId') movieId: string) {
    return this.watchHistoryService.getFilmProgress(req.user.userId, movieId);
  }

  @Get('recent')
  @ApiOperation({ summary: 'Lấy danh sách phim đã xem gần đây' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Số lượng phim (mặc định 20)' })
  getRecent(@Req() req: any, @Query('limit') limit: string = '20') {
    return this.watchHistoryService.getRecentWatched(req.user.userId, Number(limit));
  }

  @Delete('film/:movieId')
  @ApiOperation({ summary: 'Xóa lịch sử xem của một bộ phim (hoặc tập cụ thể)' })
  @ApiParam({ name: 'movieId', required: true, description: 'ID của phim' })
  @ApiQuery({ name: 'episode_slug', required: false, type: String, description: 'Slug tập phim (nếu không truyền sẽ xóa toàn bộ phim)' })
  removeHistory(@Req() req: any, @Param('movieId') movieId: string, @Query('episode_slug') episodeSlug?: string) {
    return this.watchHistoryService.remove(req.user.userId, movieId, episodeSlug);
  }
}