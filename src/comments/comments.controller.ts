import {
  Controller, Get, Post, Put, Delete,
  Param, Body, Query, UseGuards, Request,
} from '@nestjs/common';
import {
  ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiQuery,
} from '@nestjs/swagger';
import { CommentsService } from './comments.service.js';
import { CreateCommentDto } from './dto/create-comment.dto.js';
import { UpdateCommentStatusDto } from './dto/update-comment-status.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RoleGuard } from '../auth/role.guard.js';
import { Permissions } from '../auth/permissions.decorator.js';

@ApiTags('comments')
@Controller('comments')
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Get()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('comment:read')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy tất cả bình luận cho Admin (phân trang, lọc)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'movie_slug', required: false, type: String })
  @ApiQuery({ name: 'is_approved', required: false, type: Boolean })
  @ApiQuery({ name: 'search', required: false, type: String })
  findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('movie_slug') movie_slug?: string,
    @Query('is_approved') is_approved?: string,
    @Query('search') search?: string,
  ) {
    return this.commentsService.findAll({
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
      movie_slug,
      is_approved: is_approved !== undefined ? is_approved === 'true' : undefined,
      search,
    });
  }

  @Get(':movie_slug')
  @ApiOperation({ summary: 'Lấy danh sách bình luận của 1 bộ phim theo slug' })
  @ApiParam({ name: 'movie_slug', description: 'Slug của bộ phim' })
  findByMovie(@Param('movie_slug') movie_slug: string) {
    return this.commentsService.findByMovieSlug(movie_slug);
  }

  @Get(':movie_slug/rating')
  @ApiOperation({ summary: 'Lấy điểm đánh giá trung bình của 1 bộ phim' })
  @ApiParam({ name: 'movie_slug', description: 'Slug của bộ phim' })
  getRating(@Param('movie_slug') movie_slug: string) {
    return this.commentsService.getAverageRating(movie_slug);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Đăng bình luận cho phim (Yêu cầu đăng nhập)' })
  create(
    @Request() req: { user: { userId: string } },
    @Body() dto: CreateCommentDto,
  ) {
    return this.commentsService.create(req.user.userId, dto);
  }

  @Post(':id/like')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Thích / Thả tim bình luận' })
  @ApiParam({ name: 'id', description: 'ID của bình luận' })
  like(@Param('id') id: string) {
    return this.commentsService.toggleLike(id);
  }

  @Put(':id/status')
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('comment:manage')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Duyệt hoặc ẩn bình luận (Admin)' })
  @ApiParam({ name: 'id', description: 'ID của bình luận' })
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateCommentStatusDto,
  ) {
    return this.commentsService.updateStatus(id, dto.is_approved);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Xóa bình luận (Chủ sở hữu hoặc Admin)' })
  @ApiParam({ name: 'id', description: 'ID của bình luận cần xóa' })
  remove(
    @Param('id') id: string,
    @Request() req: { user: { userId: string; role?: string } },
  ) {
    return this.commentsService.remove(id, req.user.userId, req.user.role);
  }
}
