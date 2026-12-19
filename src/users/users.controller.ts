import {
  Controller, Get, Post, Put, Delete, Body, Param,
  UseGuards, Query, Request, Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { clearAuthCookies } from '../auth/auth-cookies.js';
import {
  ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiQuery,
} from '@nestjs/swagger';
import { UsersService } from './users.service.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { AdminUpdateUserDto } from './dto/admin-update-user.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RoleGuard } from '../auth/role.guard.js';
import { Permissions } from '../auth/permissions.decorator.js';

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  // Current Logged-in User Endpoints (Must be declared before :id)
  @Get('me')
  @ApiOperation({ summary: 'Lấy thông tin tài khoản hiện tại' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  getProfile(@Request() req: { user: { userId: string } }) {
    return this.usersService.getProfile(req.user.userId);
  }

  @Put('me')
  @ApiOperation({ summary: 'Cập nhật thông tin tài khoản hiện tại' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  updateProfile(@Request() req: { user: { userId: string } }, @Body() dto: UpdateUserDto) {
    return this.usersService.updateProfile(req.user.userId, dto);
  }

  @Put('me/password')
  @ApiOperation({ summary: 'Đổi mật khẩu tài khoản hiện tại' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  changePassword(@Request() req: { user: { userId: string } }, @Body() dto: ChangePasswordDto) {
    return this.usersService.changePassword(req.user.userId, dto);
  }

  @Delete('me')
  @ApiOperation({ summary: 'Tự xóa tài khoản hiện tại và toàn bộ dữ liệu cá nhân' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async deleteMyAccount(
    @Request() req: { user: { userId: string } },
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.usersService.deleteMyAccount(req.user.userId);
    clearAuthCookies(res);
    return result;
  }

  @Get('me/favorites')
  @ApiOperation({ summary: 'Lấy danh sách phim yêu thích của tài khoản' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  getFavorites(@Request() req: { user: { userId: string } }) {
    return this.usersService.getFavorites(req.user.userId);
  }

  @Post('me/favorites/:movieId')
  @ApiOperation({ summary: 'Thêm hoặc xóa phim khỏi danh sách yêu thích' })
  @ApiParam({ name: 'movieId', description: 'ID phim' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  toggleFavorite(@Request() req: { user: { userId: string } }, @Param('movieId') movieId: string) {
    return this.usersService.toggleFavorite(req.user.userId, movieId);
  }

  // Admin User Management Endpoints
  @Get()
  @ApiOperation({ summary: 'Lấy danh sách người dùng (Admin)' })
  @ApiQuery({ name: 'search', required: false, description: 'Tìm theo username, email, name' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('user:read')
  findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
  ) {
    return this.usersService.findAll(Number(page) || 1, Number(limit) || 20, search);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Lấy thông tin người dùng theo ID (Admin)' })
  @ApiBearerAuth()
  @ApiParam({ name: 'id', description: 'ID của người dùng' })
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('user:read')
  findOne(@Param('id') id: string) {
    return this.usersService.findById(id);
  }

  @Post()
  @ApiOperation({ summary: 'Tạo người dùng mới (Admin)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('user:create')
  create(@Body() dto: CreateUserDto) {
    return this.usersService.create(dto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Cập nhật người dùng theo ID (Admin)' })
  @ApiBearerAuth()
  @ApiParam({ name: 'id', description: 'ID của người dùng' })
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('user:update')
  update(@Param('id') id: string, @Body() dto: AdminUpdateUserDto) {
    return this.usersService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Xóa người dùng theo ID (Admin)' })
  @ApiBearerAuth()
  @ApiParam({ name: 'id', description: 'ID của người dùng' })
  @UseGuards(JwtAuthGuard, RoleGuard)
  @Permissions('user:delete')
  remove(@Param('id') id: string, @Request() req: { user: { userId: string } }) {
    return this.usersService.remove(id, req.user.userId);
  }
}

