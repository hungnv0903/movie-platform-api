import { Controller, Post, Get, Put, Delete, Param, Query, Body, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiParam, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { FilmReportsService } from './film-reports.service.js';
import { CreateFilmReportDto } from './dto/create-film-report.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RoleGuard } from '../auth/role.guard.js';

@ApiTags('film-reports')
@Controller('film-reports')
export class FilmReportsController {
  constructor(private readonly filmReportsService: FilmReportsService) {}

  @Post()
  @ApiOperation({ summary: 'Gửi báo cáo lỗi phim (không cần đăng nhập)' })
  @ApiBody({ type: CreateFilmReportDto })
  create(@Req() req: any, @Body() dto: CreateFilmReportDto) {
    const userId = req.user?.userId || req.user?.sub;
    return this.filmReportsService.create(userId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách báo cáo (Admin)' })
  @ApiQuery({ name: 'status', required: false, type: String, enum: ['pending', 'resolved', 'ignored'] })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  findAll(@Query('status') status?: string, @Query('page') page: string = '1', @Query('limit') limit: string = '20') {
    return this.filmReportsService.findAll(status, Number(page), Number(limit));
  }

  @Get('movie/:movieId')
  @ApiOperation({ summary: 'Lấy báo cáo của một phim (Admin)' })
  @ApiParam({ name: 'movieId', required: true, description: 'ID của phim' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  findByMovie(@Param('movieId') movieId: string) {
    return this.filmReportsService.findByMovie(movieId);
  }

  @Put(':id/status')
  @ApiOperation({ summary: 'Cập nhật trạng thái báo cáo (Admin)' })
  @ApiParam({ name: 'id', required: true, description: 'ID của báo cáo' })
  @ApiBody({ schema: { properties: { status: { type: 'string', enum: ['pending', 'resolved', 'ignored'] } } } })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  updateStatus(@Param('id') id: string, @Body('status') status: 'pending' | 'resolved' | 'ignored') {
    return this.filmReportsService.updateStatus(id, status);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Xóa báo cáo (Admin)' })
  @ApiParam({ name: 'id', required: true, description: 'ID của báo cáo' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  remove(@Req() req: any, @Param('id') id: string) {
    const userId = req.user?.userId || req.user?.sub;
    return this.filmReportsService.remove(id, userId);
  }
}