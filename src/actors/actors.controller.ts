import { Controller, Get, Post, Put, Delete, Param, Query, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiParam, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { ActorsService } from './actors.service.js';
import { CreateActorDto } from './dto/create-actor.dto.js';
import { UpdateActorDto } from './dto/update-actor.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RoleGuard } from '../auth/role.guard.js';
import { Permissions } from '../auth/permissions.decorator.js';

@ApiTags('actors')
@Controller('actors')
export class ActorsController {
  constructor(private readonly actorsService: ActorsService) {}

  @Post('sync-avatars')
  @ApiOperation({ summary: 'Kích hoạt cào và đồng bộ ảnh đại diện diễn viên từ TMDB (Admin)' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Số lượng diễn viên cần xử lý (mặc định: 50)' })
  @ApiQuery({ name: 'force', required: false, type: Boolean, description: 'Bắt buộc quét lại toàn bộ kể cả đã có ảnh' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('actor:update')
  syncAvatars(
    @Query('limit') limit?: string,
    @Query('force') force?: string,
  ) {
    return this.actorsService.syncAllActorAvatars(
      Number(limit) || 50,
      force === 'true',
    );
  }

  @Post(':id/sync-avatar')
  @ApiOperation({ summary: 'Cào và cập nhật ảnh TMDB cho 1 diễn viên theo ID (Admin)' })
  @ApiParam({ name: 'id', required: true, description: 'ID của diễn viên' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('actor:update')
  syncSingleAvatar(@Param('id') id: string) {
    return this.actorsService.syncActorAvatar(id);
  }

  @Post()
  @ApiOperation({ summary: 'Tạo diễn viên mới (Admin)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('actor:create')
  @ApiBody({ type: CreateActorDto })
  create(@Body() dto: CreateActorDto) {
    return this.actorsService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách diễn viên có phân trang' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Số trang' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Số lượng mỗi trang' })
  @ApiQuery({ name: 'is_public', required: false, type: Boolean, description: 'Lọc theo trạng thái công khai' })
  @ApiQuery({ name: 'keyword', required: false, type: String, description: 'Tìm theo tên, slug hoặc quốc tịch' })
  findAll(
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '20',
    @Query('is_public') isPublic?: string,
    @Query('keyword') keyword?: string,
  ) {
    return this.actorsService.findAll(
      Number(page),
      Number(limit),
      isPublic !== undefined ? isPublic === 'true' : undefined,
      keyword,
    );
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
  @ApiOperation({ summary: 'Cập nhật diễn viên (Admin)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('actor:update')
  @ApiParam({ name: 'id', required: true, description: 'ID của diễn viên' })
  @ApiBody({ type: UpdateActorDto })
  update(@Param('id') id: string, @Body() dto: UpdateActorDto) {
    return this.actorsService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Xóa diễn viên (Admin)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('actor:delete')
  @ApiParam({ name: 'id', required: true, description: 'ID của diễn viên' })
  remove(@Param('id') id: string) {
    return this.actorsService.remove(id);
  }
}