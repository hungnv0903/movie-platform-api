import { Controller, Get, Post, Put, Delete, Param, Query, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam, ApiQuery, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { CategoriesService } from './categories.service.js';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RoleGuard } from '../auth/role.guard.js';
import { Permissions } from '../auth/permissions.decorator.js';

@ApiTags('categories')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách Thể loại phim (mặc định chỉ lấy công khai)' })
  @ApiQuery({
    name: 'is_public',
    required: false,
    type: String,
    description: 'Lọc trạng thái công khai (true, false, all). Mặc định: true',
  })
  findAll(@Query('is_public') isPublic?: string) {
    const parsed: boolean | 'all' =
      isPublic === 'all' ? 'all' : isPublic === 'false' ? false : true;
    return this.categoriesService.findAll(parsed);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Lấy chi tiết thể loại theo ID' })
  @ApiParam({ name: 'id', required: true, description: 'ID của thể loại' })
  findById(@Param('id') id: string) {
    return this.categoriesService.findById(id);
  }

  @Post()
  @ApiOperation({ summary: 'Tạo thể loại mới (Admin)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('category:create')
  @ApiBody({ type: CreateCategoryDto })
  create(@Body() dto: CreateCategoryDto) {
    return this.categoriesService.create(dto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Cập nhật thể loại (Admin)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('category:update')
  @ApiParam({ name: 'id', required: true, description: 'ID của thể loại' })
  @ApiBody({ type: UpdateCategoryDto })
  update(@Param('id') id: string, @Body() dto: UpdateCategoryDto) {
    return this.categoriesService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Xóa thể loại (Admin)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('category:delete')
  @ApiParam({ name: 'id', required: true, description: 'ID của thể loại' })
  remove(@Param('id') id: string) {
    return this.categoriesService.remove(id);
  }
}

