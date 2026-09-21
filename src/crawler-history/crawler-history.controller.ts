import { Controller, Get, Post, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { CrawlerHistoryService } from './crawler-history.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { UseGuards } from '@nestjs/common';

@ApiTags('crawler-history')
@Controller('crawler-history')
export class CrawlerHistoryController {
  constructor(private readonly service: CrawlerHistoryService) {}

  @Get()
  @ApiOperation({ summary: 'Danh sách lịch sử crawler' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  findAll(@Query('page') page?: string, @Query('limit') limit?: string) {
    return this.service.findAll(Number(page) || 1, Number(limit) || 20);
  }

  @Get('dashboard')
  @ApiOperation({ summary: 'Tổng quan lịch sử crawler' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  dashboard() {
    return this.service.getDashboard();
  }
}
