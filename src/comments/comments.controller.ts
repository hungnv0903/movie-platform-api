import {
  Controller, Get, Post, Delete,
  Param, Body, UseGuards, Request,
} from '@nestjs/common';
import {
  ApiTags, ApiOperation, ApiBearerAuth, ApiParam,
} from '@nestjs/swagger';
import { CommentsService } from './comments.service.js';
import { CreateCommentDto } from './dto/create-comment.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';

@ApiTags('comments')
@Controller('comments')
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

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

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Xóa bình luận của mình (Yêu cầu đăng nhập)' })
  @ApiParam({ name: 'id', description: 'ID của bình luận cần xóa' })
  remove(
    @Param('id') id: string,
    @Request() req: { user: { userId: string } },
  ) {
    return this.commentsService.remove(id, req.user.userId);
  }
}
