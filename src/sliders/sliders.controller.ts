import { Body, Controller, Get, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { SlidersService } from './sliders.service.js';
import { UpdateSliderDto } from './dto/update-slider.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RoleGuard } from '../auth/role.guard.js';
import { Permissions } from '../auth/permissions.decorator.js';

@ApiTags('sliders')
@Controller('sliders')
export class SlidersController {
  constructor(private readonly slidersService: SlidersService) {}

  @Get('home')
  @ApiOperation({ summary: 'Lấy danh sách phim hiển thị trên slider trang chủ (công khai)' })
  getHomeSlider() {
    return this.slidersService.getHomeSlider();
  }

  @Get('admin')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('movie:update')
  @ApiOperation({ summary: 'Lấy cấu hình slider trang chủ (Admin)' })
  getAdminSlider() {
    return this.slidersService.getAdminSlider();
  }

  @Put('admin')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('movie:update')
  @ApiBody({ type: UpdateSliderDto })
  @ApiOperation({ summary: 'Cập nhật cấu hình slider trang chủ (Admin)' })
  updateHomeSlider(@Body() dto: UpdateSliderDto) {
    return this.slidersService.updateHomeSlider(dto);
  }

  @Post('admin/refresh')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('movie:update')
  @ApiOperation({ summary: 'Chốt lại snapshot phim mới nhất cho slider trang chủ ngay lập tức (Admin)' })
  refreshLatestSnapshot() {
    return this.slidersService.refreshLatestSnapshot();
  }

  @Post('admin/sync-backdrops')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('movie:update')
  @ApiQuery({ name: 'force', required: false, type: Boolean, description: 'Bắt buộc tải lại backdrop từ TMDB dù phim đã có backdrop_url' })
  @ApiOperation({ summary: 'Đồng bộ ảnh nền HD (w1280) từ TMDB cho các phim trong slider trang chủ (Admin)' })
  syncHomeSliderBackdrops(@Query('force') force?: string) {
    return this.slidersService.syncHomeSliderBackdrops(force === 'true');
  }
}
