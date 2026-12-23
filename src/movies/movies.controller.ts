import { Controller, Get, Post, Put, Delete, Param, Query, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiParam, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { MoviesService } from './movies.service.js';
import { CreateMovieDto } from './dto/create-movie.dto.js';
import { UpdateMovieDto } from './dto/update-movie.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RoleGuard } from '../auth/role.guard.js';
import { Permissions } from '../auth/permissions.decorator.js';

@ApiTags('movies')
@Controller('movies')
export class MoviesController {
  constructor(private readonly moviesService: MoviesService) {}

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách phim với bộ lọc nâng cao' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Số trang' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Số lượng phim mỗi trang' })
  @ApiQuery({ name: 'category', required: false, type: String, description: 'ID hoặc slug thể loại' })
  @ApiQuery({ name: 'country', required: false, type: String, description: 'ID hoặc slug quốc gia' })
  @ApiQuery({ name: 'type', required: false, type: String, description: 'Loại phim (phim-bo, phim-le, hoat-hinh, tv-shows)' })
  @ApiQuery({ name: 'status', required: false, type: String, description: 'Trạng thái (completed, ongoing, trailer, all)' })
  @ApiQuery({ name: 'year', required: false, type: Number, description: 'Năm phát hành' })
  @ApiQuery({ name: 'sort', required: false, type: String, description: 'Sắp xếp (VD: -year, -createdAt, -view, year, name). Mặc định: -year' })
  @ApiQuery({ name: 'keyword', required: false, type: String, description: 'Từ khóa tìm kiếm tên phim' })
  @ApiQuery({ name: 'actor', required: false, type: String, description: 'ID diễn viên hoặc tên diễn viên' })
  @ApiQuery({ name: 'chieurap', required: false, type: Boolean, description: 'Lọc phim chiếu rạp' })
  @ApiQuery({ name: 'is_public', required: false, type: String, description: 'Lọc trạng thái công khai (true, false, all). Mặc định: true' })
  findAll(
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '24',
    @Query('category') category?: string,
    @Query('country') country?: string,
    @Query('type') type?: string,
    @Query('status') status?: string,
    @Query('year') year?: string,
    @Query('sort') sort?: string,
    @Query('keyword') keyword?: string,
    @Query('actor') actor?: string,
    @Query('chieurap') chieurap?: string,
    @Query('is_public') isPublic?: string,
  ) {
    const parsedIsPublic: boolean | 'all' =
      isPublic === 'all' ? 'all' : isPublic === 'false' ? false : true;
    return this.moviesService.findAll({
      page: Number(page),
      limit: Number(limit),
      category,
      country,
      type,
      status,
      year: year ? Number(year) : undefined,
      sort,
      keyword,
      actor,
      chieurap: chieurap !== undefined ? chieurap === 'true' : undefined,
      is_public: parsedIsPublic,
    });
  }

  @Get('search')
  @ApiOperation({ summary: 'Tìm kiếm phim theo tên (có phân trang)' })
  @ApiQuery({ name: 'keyword', required: true, type: String, description: 'Từ khóa tìm kiếm' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Số trang' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Số lượng mỗi trang' })
  search(
    @Query('keyword') keyword: string,
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '20',
  ) {
    return this.moviesService.search(keyword, Number(page), Number(limit));
  }

  @Get('types/list')
  @ApiOperation({ summary: 'Lấy danh sách các loại phim có sẵn' })
  getTypes() {
    return this.moviesService.getMovieTypes();
  }

  @Get('years/list')
  @ApiOperation({ summary: 'Lấy danh sách năm phát hành có sẵn' })
  getYears() {
    return this.moviesService.getMovieYears();
  }

  @Get('stats/views')
  @ApiOperation({ summary: 'Thống kê lượt xem theo khoảng thời gian (24h, 7d, 28d, 90d, 180d, 365d hoặc tùy chỉnh from/to) (Admin)' })
  @ApiQuery({ name: 'range', required: false, type: String, description: '24h | 7d | 28d | 90d | 180d | 365d' })
  @ApiQuery({ name: 'from', required: false, type: String, description: 'Ngày bắt đầu (YYYY-MM-DD)' })
  @ApiQuery({ name: 'to', required: false, type: String, description: 'Ngày kết thúc (YYYY-MM-DD)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('movie:update')
  getViewStats(
    @Query('range') range?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.moviesService.getViewStats({ range, from, to });
  }

  @Get('id/:id')
  @ApiOperation({ summary: 'Lấy chi tiết 1 bộ phim theo ID' })
  @ApiParam({ name: 'id', required: true, description: 'ID của phim' })
  findById(@Param('id') id: string) {
    return this.moviesService.findById(id);
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Lấy chi tiết 1 bộ phim theo slug' })
  @ApiParam({ name: 'slug', required: true, description: 'Slug của phim (Ví dụ: ngoi-truong-xac-song)' })
  findOne(@Param('slug') slug: string) {
    return this.moviesService.findBySlug(slug);
  }

  @Post(':slug/view')
  @ApiOperation({ summary: 'Tăng lượt xem của phim theo slug' })
  @ApiParam({ name: 'slug', required: true, description: 'Slug của phim' })
  incrementView(@Param('slug') slug: string) {
    return this.moviesService.incrementView(slug);
  }

  @Post()
  @ApiOperation({ summary: 'Tạo phim mới (Admin)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('movie:create')
  @ApiBody({ type: CreateMovieDto })
  create(@Body() dto: CreateMovieDto) {
    return this.moviesService.create(dto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Cập nhật phim theo ID (Admin)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('movie:update')
  @ApiParam({ name: 'id', required: true, description: 'ID của phim' })
  @ApiBody({ type: UpdateMovieDto })
  update(@Param('id') id: string, @Body() dto: UpdateMovieDto) {
    return this.moviesService.update(id, dto);
  }

  @Post(':id/sync-backdrop')
  @ApiOperation({ summary: 'Đồng bộ ảnh nền HD (w1280) từ TMDB cho 1 bộ phim (Admin)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('movie:update')
  @ApiParam({ name: 'id', required: true, description: 'ID của phim' })
  @ApiQuery({ name: 'force', required: false, type: Boolean, description: 'Bắt buộc ghi đè backdrop_url hiện có' })
  syncBackdrop(@Param('id') id: string, @Query('force') force?: string) {
    return this.moviesService.syncBackdrop(id, force === 'true');
  }

  @Post(':id/check-stream')
  @ApiOperation({ summary: 'Kiểm tra tình trạng link m3u8 của phim (Admin)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('movie:update')
  @ApiParam({ name: 'id', required: true, description: 'ID của phim' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Số tập mẫu cần kiểm tra (1-12, mặc định 6)' })
  checkStream(@Param('id') id: string, @Query('limit') limit?: string) {
    return this.moviesService.checkStreams(id, limit ? Number(limit) : 6);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Xóa phim theo ID (Admin)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('movie:delete')
  @ApiParam({ name: 'id', required: true, description: 'ID của phim' })
  remove(@Param('id') id: string) {
    return this.moviesService.remove(id);
  }
}
