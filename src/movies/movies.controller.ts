import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiParam } from '@nestjs/swagger';
import { MoviesService } from './movies.service.js';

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
  @ApiQuery({ name: 'status', required: false, type: String, description: 'Trạng thái (completed, ongoing, trailer)' })
  @ApiQuery({ name: 'year', required: false, type: Number, description: 'Năm phát hành' })
  @ApiQuery({ name: 'sort', required: false, type: String, description: 'Sắp xếp (VD: -createdAt, -view, year, name)' })
  @ApiQuery({ name: 'keyword', required: false, type: String, description: 'Từ khóa tìm kiếm tên phim' })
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

  @Get(':slug')
  @ApiOperation({ summary: 'Lấy chi tiết 1 bộ phim theo slug' })
  @ApiParam({ name: 'slug', required: true, description: 'Slug của phim (Ví dụ: ngoi-truong-xac-song)' })
  findOne(@Param('slug') slug: string) {
    return this.moviesService.findBySlug(slug);
  }
}