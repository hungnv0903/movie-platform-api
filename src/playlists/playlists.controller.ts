import { Controller, Post, Get, Put, Delete, Param, Query, Body, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiParam, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { PlaylistsService } from './playlists.service.js';
import { CreatePlaylistDto } from './dto/create-playlist.dto.js';
import { UpdatePlaylistDto } from './dto/update-playlist.dto.js';
import { AddMovieToPlaylistDto } from './dto/add-movie-to-playlist.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';

@ApiTags('playlists')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('playlists')
export class PlaylistsController {
  constructor(private readonly playlistsService: PlaylistsService) {}

  @Post()
  @ApiOperation({ summary: 'Tạo playlist mới' })
  @ApiBody({ type: CreatePlaylistDto })
  create(@Req() req: any, @Body() dto: CreatePlaylistDto) {
    return this.playlistsService.create(req.user.userId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách playlist của user' })
  @ApiQuery({ name: 'is_public', required: false, type: Boolean, description: 'Lọc playlist công khai' })
  findAll(@Req() req: any, @Query('is_public') isPublic?: string) {
    return this.playlistsService.findAll(req.user.userId, isPublic !== undefined ? isPublic === 'true' : undefined);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Lấy chi tiết playlist' })
  @ApiParam({ name: 'id', required: true, description: 'ID của playlist' })
  findById(@Req() req: any, @Param('id') id: string) {
    return this.playlistsService.findById(id, req.user.userId);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Cập nhật playlist' })
  @ApiParam({ name: 'id', required: true, description: 'ID của playlist' })
  @ApiBody({ type: UpdatePlaylistDto })
  update(@Req() req: any, @Param('id') id: string, @Body() dto: UpdatePlaylistDto) {
    return this.playlistsService.update(id, req.user.userId, dto);
  }

  @Post(':id/movies')
  @ApiOperation({ summary: 'Thêm phim vào playlist' })
  @ApiParam({ name: 'id', required: true, description: 'ID của playlist' })
  @ApiBody({ type: AddMovieToPlaylistDto })
  addMovie(@Req() req: any, @Param('id') id: string, @Body() dto: AddMovieToPlaylistDto) {
    return this.playlistsService.addMovie(id, req.user.userId, dto.movie_id);
  }

  @Delete(':id/movies/:movieId')
  @ApiOperation({ summary: 'Xóa phim khỏi playlist' })
  @ApiParam({ name: 'id', required: true, description: 'ID của playlist' })
  @ApiParam({ name: 'movieId', required: true, description: 'ID của phim' })
  removeMovie(@Req() req: any, @Param('id') id: string, @Param('movieId') movieId: string) {
    return this.playlistsService.removeMovie(id, req.user.userId, movieId);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Xóa playlist' })
  @ApiParam({ name: 'id', required: true, description: 'ID của playlist' })
  remove(@Req() req: any, @Param('id') id: string) {
    return this.playlistsService.remove(id, req.user.userId);
  }
}