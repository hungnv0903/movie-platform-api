import {
  Controller, Get, Post, Put, Delete, Body, Param,
  UseGuards, Query, Request,
} from '@nestjs/common';
import {
  ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiQuery,
} from '@nestjs/swagger';
import { UsersService } from './users.service.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RoleGuard } from '../auth/role.guard.js';

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách người dùng (Admin)' })
  @ApiQuery({ name: 'search', required: false, description: 'Tìm theo username, email, name' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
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
  findOne(@Param('id') id: string) {
    return this.usersService.findById(id);
  }

  @Post()
  @ApiOperation({ summary: 'Tạo người dùng mới (Admin)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  create(@Body() dto: CreateUserDto) {
    return this.usersService.create(dto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Cập nhật người dùng theo ID (Admin)' })
  @ApiBearerAuth()
  @ApiParam({ name: 'id', description: 'ID của người dùng' })
  @UseGuards(JwtAuthGuard, RoleGuard)
  update(@Param('id') id: string, @Body() dto: UpdateUserDto) {
    return this.usersService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Xóa người dùng theo ID (Admin)' })
  @ApiBearerAuth()
  @ApiParam({ name: 'id', description: 'ID của người dùng' })
  @UseGuards(JwtAuthGuard, RoleGuard)
  remove(@Param('id') id: string, @Request() req: { user: { userId: string } }) {
    return this.usersService.remove(id, req.user.userId);
  }

  @Get('me')
  @ApiOperation({ summary: 'Lấy thông tin tài khoản hiện tại' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  getProfile(@Request() req: { user: { userId: string } }) {
    return this.usersService.getProfile(req.user.userId);
  }
}
