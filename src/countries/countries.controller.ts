import { Controller, Get, Post, Put, Delete, Param, Query, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam, ApiQuery, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { CountriesService } from './countries.service.js';
import { CreateCountryDto, UpdateCountryDto } from './dto/country.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RoleGuard } from '../auth/role.guard.js';
import { Permissions } from '../auth/permissions.decorator.js';

@ApiTags('countries')
@Controller('countries')
export class CountriesController {
  constructor(private readonly countriesService: CountriesService) {}

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách Quốc gia phim (mặc định chỉ lấy công khai)' })
  @ApiQuery({
    name: 'is_public',
    required: false,
    type: String,
    description: 'Lọc trạng thái công khai (true, false, all). Mặc định: true',
  })
  findAll(@Query('is_public') isPublic?: string) {
    const parsed: boolean | 'all' =
      isPublic === 'all' ? 'all' : isPublic === 'false' ? false : true;
    return this.countriesService.findAll(parsed);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Lấy chi tiết quốc gia theo ID' })
  @ApiParam({ name: 'id', required: true, description: 'ID của quốc gia' })
  findById(@Param('id') id: string) {
    return this.countriesService.findById(id);
  }

  @Post()
  @ApiOperation({ summary: 'Tạo quốc gia mới (Admin)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('country:create')
  @ApiBody({ type: CreateCountryDto })
  create(@Body() dto: CreateCountryDto) {
    return this.countriesService.create(dto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Cập nhật quốc gia (Admin)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('country:update')
  @ApiParam({ name: 'id', required: true, description: 'ID của quốc gia' })
  @ApiBody({ type: UpdateCountryDto })
  update(@Param('id') id: string, @Body() dto: UpdateCountryDto) {
    return this.countriesService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Xóa quốc gia (Admin)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('country:delete')
  @ApiParam({ name: 'id', required: true, description: 'ID của quốc gia' })
  remove(@Param('id') id: string) {
    return this.countriesService.remove(id);
  }
}

