import { Controller, Get, Delete, Query, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { CacheService } from './cache.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RoleGuard } from '../auth/role.guard.js';
import { Permissions } from '../auth/permissions.decorator.js';
import { DeleteCacheKeysDto } from './dto/delete-cache-keys.dto.js';

@ApiTags('cache')
@Controller('cache')
export class CacheController {
  constructor(private readonly cacheService: CacheService) {}

  @Get()
  @ApiOperation({ summary: 'Thông tin & thống kê Redis (Admin)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('cache:read')
  getInfo() {
    return this.cacheService.getInfo();
  }

  @Get('keys')
  @ApiOperation({ summary: 'Danh sách key trong cache (Admin)' })
  @ApiQuery({ name: 'pattern', required: false, description: 'Biểu thức khớp key (VD: crawler:*)' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Số key tối đa (max 500)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('cache:read')
  getKeys(@Query('pattern') pattern?: string, @Query('limit') limit?: string) {
    return this.cacheService.getKeys(pattern || '*', Number(limit) || 100);
  }

  @Delete('keys')
  @ApiOperation({ summary: 'Xóa các key cache được chỉ định (Admin)' })
  @ApiBody({ type: DeleteCacheKeysDto })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('cache:delete')
  deleteKeys(@Body() dto: DeleteCacheKeysDto) {
    return this.cacheService.deleteKeys(dto.keys);
  }

  @Delete()
  @ApiOperation({ summary: 'Xóa toàn bộ cache (FLUSHDB) (Admin)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('cache:flush')
  flush() {
    return this.cacheService.flushAll();
  }
}