import { Controller, Get, Post, Put, Delete, Param, Query, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiParam, ApiBody } from '@nestjs/swagger';
import { ActorsService } from './actors.service.js';
import { CreateActorDto } from './dto/create-actor.dto.js';
import { UpdateActorDto } from './dto/update-actor.dto.js';

@ApiTags('actors')
@Controller('actors')
export class ActorsController {
  constructor(private readonly actorsService: ActorsService) {}

  @Post()
  @ApiOperation({ summary: 'Tạo diễn viên mới' })
  @ApiBody({ type: CreateActorDto })
  create(@Body() dto: CreateActorDto) {
    return this.actorsService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách diễn viên có phân trang' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Số trang' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Số lượng mỗi trang' })
  @ApiQuery({ name: 'is_public', required: false, type: Boolean, description: 'Lọc theo trạng thái công khai' })
  findAll(@Query('page') page: string = '1', @Query('limit') limit: string = '20', @Query('is_public') isPublic?: string) {
    return this.actorsService.findAll(Number(page), Number(limit), isPublic !== undefined ? isPublic === 'true' : undefined);
  }

  @Get('slug/:slug')
  @ApiOperation({ summary: 'Lấy chi tiết diễn viên theo slug' })
  @ApiParam({ name: 'slug', required: true, description: 'Slug của diễn viên' })
  findBySlug(@Param('slug') slug: string) {
    return this.actorsService.findBySlug(slug);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Lấy chi tiết diễn viên theo ID' })
  @ApiParam({ name: 'id', required: true, description: 'ID của diễn viên' })
  findById(@Param('id') id: string) {
    return this.actorsService.findById(id);
  }

  @Get(':id/movies')
  @ApiOperation({ summary: 'Lấy danh sách phim của diễn viên' })
  @ApiParam({ name: 'id', required: true, description: 'ID của diễn viên' })
  getMovies(@Param('id') id: string) {
    return this.actorsService.getMoviesByActor(id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Cập nhật diễn viên' })
  @ApiParam({ name: 'id', required: true, description: 'ID của diễn viên' })
  @ApiBody({ type: UpdateActorDto })
  update(@Param('id') id: string, @Body() dto: UpdateActorDto) {
    return this.actorsService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Xóa diễn viên' })
  @ApiParam({ name: 'id', required: true, description: 'ID của diễn viên' })
  remove(@Param('id') id: string) {
    return this.actorsService.remove(id);
  }
}