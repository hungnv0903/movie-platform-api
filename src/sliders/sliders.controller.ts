import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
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
}
