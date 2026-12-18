import { Controller, Post, Get, Put, Delete, Param, Query, Body, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiParam, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { FilmReportsService } from './film-reports.service.js';
import { CreateFilmReportDto } from './dto/create-film-report.dto.js';
import { UpdateFilmReportStatusDto } from './dto/update-film-report-status.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { OptionalJwtAuthGuard } from '../auth/optional-jwt-auth.guard.js';
import { RoleGuard } from '../auth/role.guard.js';
import { Permissions } from '../auth/permissions.decorator.js';

@ApiTags('film-reports')
@Controller('film-reports')
export class FilmReportsController {
  constructor(private readonly filmReportsService: FilmReportsService) {}

  @Post()
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'Gửi báo cáo lỗi phim (không bắt buộc đăng nhập)' })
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
  @Permissions('report:read')
  findAll(@Query('status') status?: string, @Query('page') page: string = '1', @Query('limit') limit: string = '20') {
    return this.filmReportsService.findAll(status, Number(page), Number(limit));
  }

  @Get('movie/:movieId')
  @ApiOperation({ summary: 'Lấy báo cáo của một phim (Admin)' })
  @ApiParam({ name: 'movieId', required: true, description: 'ID của phim' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('report:read')
  findByMovie(@Param('movieId') movieId: string) {
    return this.filmReportsService.findByMovie(movieId);
  }

  @Put(':id/status')
  @ApiOperation({ summary: 'Cập nhật trạng thái báo cáo (Admin)' })
  @ApiParam({ name: 'id', required: true, description: 'ID của báo cáo' })
  @ApiBody({ type: UpdateFilmReportStatusDto })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('report:update')
  updateStatus(@Param('id') id: string, @Body() dto: UpdateFilmReportStatusDto) {
    return this.filmReportsService.updateStatus(id, dto.status);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Xóa báo cáo (Admin)' })
  @ApiParam({ name: 'id', required: true, description: 'ID của báo cáo' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('report:delete')
  remove(@Param('id') id: string) {
    return this.filmReportsService.remove(id);
  }
}