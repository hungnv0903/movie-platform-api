import { Controller, Post, Get, Put, Delete, Param, Query, Body, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiParam, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { RatingsService } from './ratings.service.js';
import { CreateRatingDto } from './dto/create-rating.dto.js';

@ApiTags('ratings')
@ApiBearerAuth()
@Controller('ratings')
export class RatingsController {
  constructor(private readonly ratingsService: RatingsService) {}

  @Post()
  @ApiOperation({ summary: 'Tạo đánh giá phim mới' })
  @ApiBody({ type: CreateRatingDto })
  create(@Req() req: any, @Body() dto: CreateRatingDto) {
    return this.ratingsService.create(req.user.sub, dto);
  }

  @Get('movie/:movieId')
  @ApiOperation({ summary: 'Lấy danh sách đánh giá của một phim' })
  @ApiParam({ name: 'movieId', required: true, description: 'ID của phim' })
  findByMovie(@Param('movieId') movieId: string) {
    return this.ratingsService.findByMovie(movieId);
  }

  @Get('movie/:movieId/average')
  @ApiOperation({ summary: 'Lấy điểm trung bình của một phim' })
  @ApiParam({ name: 'movieId', required: true, description: 'ID của phim' })
  getAverage(@Param('movieId') movieId: string) {
    return this.ratingsService.getAverageRating(movieId);
  }

  @Get('user')
  @ApiOperation({ summary: 'Lấy danh sách đánh giá của user hiện tại' })
  findByUser(@Req() req: any) {
    return this.ratingsService.findByUser(req.user.sub);
  }

  @Get('user/:movieId')
  @ApiOperation({ summary: 'Lấy đánh giá của user hiện tại cho một phim' })
  @ApiParam({ name: 'movieId', required: true, description: 'ID của phim' })
  getUserRating(@Req() req: any, @Param('movieId') movieId: string) {
    return this.ratingsService.getUserRating(req.user.sub, movieId);
  }

  @Put(':movieId')
  @ApiOperation({ summary: 'Cập nhật đánh giá phim' })
  @ApiParam({ name: 'movieId', required: true, description: 'ID của phim' })
  @ApiBody({ schema: { properties: { score: { type: 'number', minimum: 1, maximum: 10 }, content: { type: 'string' } } } })
  update(@Req() req: any, @Param('movieId') movieId: string, @Body() body: { score: number; content?: string }) {
    return this.ratingsService.update(req.user.sub, movieId, body.score, body.content);
  }

  @Delete(':movieId')
  @ApiOperation({ summary: 'Xóa đánh giá phim' })
  @ApiParam({ name: 'movieId', required: true, description: 'ID của phim' })
  remove(@Req() req: any, @Param('movieId') movieId: string) {
    return this.ratingsService.remove(req.user.sub, movieId);
  }
}