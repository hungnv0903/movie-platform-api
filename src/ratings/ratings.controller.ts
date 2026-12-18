import { Controller, Post, Get, Put, Delete, Param, Query, Body, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiParam, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { RatingsService } from './ratings.service.js';
import { CreateRatingDto } from './dto/create-rating.dto.js';
import { UpdateRatingDto } from './dto/update-rating.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RoleGuard } from '../auth/role.guard.js';
import { Permissions } from '../auth/permissions.decorator.js';

@ApiTags('ratings')
@Controller('ratings')
export class RatingsController {
  constructor(private readonly ratingsService: RatingsService) {}

  @Get()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('comment:read')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy tất cả đánh giá cho Admin (phân trang)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  findAllAdmin(@Query('page') page?: string, @Query('limit') limit?: string) {
    return this.ratingsService.findAll({
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
    });
  }

  @Delete('admin/:id')
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('comment:delete')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Xóa đánh giá (Admin)' })
  @ApiParam({ name: 'id', required: true, description: 'ID của đánh giá' })
  removeByAdmin(@Param('id') id: string) {
    return this.ratingsService.removeById(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Tạo đánh giá phim mới' })
  @ApiBody({ type: CreateRatingDto })
  create(@Req() req: any, @Body() dto: CreateRatingDto) {
    return this.ratingsService.create(req.user.userId, dto);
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
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy danh sách đánh giá của user hiện tại' })
  findByUser(@Req() req: any) {
    return this.ratingsService.findByUser(req.user.userId);
  }

  @Get('user/:movieId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy đánh giá của user hiện tại cho một phim' })
  @ApiParam({ name: 'movieId', required: true, description: 'ID của phim' })
  getUserRating(@Req() req: any, @Param('movieId') movieId: string) {
    return this.ratingsService.getUserRating(req.user.userId, movieId);
  }

  @Put(':movieId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cập nhật đánh giá phim' })
  @ApiParam({ name: 'movieId', required: true, description: 'ID của phim' })
  @ApiBody({ type: UpdateRatingDto })
  update(@Req() req: any, @Param('movieId') movieId: string, @Body() body: UpdateRatingDto) {
    return this.ratingsService.update(req.user.userId, movieId, body.score, body.content);
  }

  @Delete(':movieId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Xóa đánh giá phim' })
  @ApiParam({ name: 'movieId', required: true, description: 'ID của phim' })
  remove(@Req() req: any, @Param('movieId') movieId: string) {
    return this.ratingsService.remove(req.user.userId, movieId);
  }
}