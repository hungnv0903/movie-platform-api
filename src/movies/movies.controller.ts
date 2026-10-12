import { Controller, Get, Post, Put, Delete, Param, Query, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiParam, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { MoviesService } from './movies.service.js';
import { CreateMovieDto } from './dto/create-movie.dto.js';
import { UpdateMovieDto } from './dto/update-movie.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RoleGuard } from '../auth/role.guard.js';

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
  @ApiQuery({ name: 'sort', required: false, type: String, description: 'Sắp xếp (VD: -createdAt, -view, year, name)' })
  @ApiQuery({ name: 'keyword', required: false, type: String, description: 'Từ khóa tìm kiếm tên phim' })
  @ApiQuery({ name: 'actor', required: false, type: String, description: 'ID diễn viên hoặc tên diễn viên' })
  @ApiQuery({ name: 'is_public', required: false, type: Boolean, description: 'Lọc trạng thái công khai' })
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
    @Query('is_public') isPublic?: string,
  ) {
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
      is_public: isPublic !== undefined ? isPublic === 'true' : undefined,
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

  @Post()
  @ApiOperation({ summary: 'Tạo phim mới (Admin)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @ApiBody({ type: CreateMovieDto })
  create(@Body() dto: CreateMovieDto) {
    return this.moviesService.create(dto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Cập nhật phim theo ID (Admin)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @ApiParam({ name: 'id', required: true, description: 'ID của phim' })
  @ApiBody({ type: UpdateMovieDto })
  update(@Param('id') id: string, @Body() dto: UpdateMovieDto) {
    return this.moviesService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Xóa phim theo ID (Admin)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @ApiParam({ name: 'id', required: true, description: 'ID của phim' })
  remove(@Param('id') id: string) {
    return this.moviesService.remove(id);
  }
}
